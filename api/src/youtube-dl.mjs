import { readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { run } from './media.mjs';

/*
 * Downloads a YouTube video with yt-dlp for local playback. The result is then
 * handed to toWebm(), which copies VP9/AV1 + Opus streams as they are (the usual
 * case, since those formats are preferred here) or converts anything else.
 *
 * yt-dlp is run without any config files, without a cache, with Node as its
 * JavaScript runtime (bundled solver scripts; nothing is fetched at run time),
 * a size cap and a time limit. Only the 11-character video id is ever passed.
 */

export const ytdlpBin = () => process.env.YTDLP_BIN || 'yt-dlp';

/** Only a plain http(s)://host[:port] address is accepted for the PO-token server. */
export const POT_URL = /^https?:\/\/[A-Za-z0-9.-]+(:\d{1,5})?\/?$/;

/** yt-dlp's arguments (exported for tests). */
export function ytdlpArgs(id, outDir, stem, { maxBytes, cookiesFile, potUrl } = {}) {
  const args = [
    '--ignore-config', '--no-cache-dir', '--no-playlist', '--no-progress', '--no-warnings',
    '--js-runtimes', 'node', '--no-remote-components',
    '--socket-timeout', '30', '--retries', '3',
    '--max-filesize', String(maxBytes),
    // Up to 1080p, preferring the codecs WebM can hold so no re-encoding is needed.
    '-f', 'bv*[height<=1080]+ba/b[height<=1080]/bv*+ba/b',
    '-S', 'res:1080,vcodec:vp9,acodec:opus',
    '--merge-output-format', 'mkv',
    '-o', join(outDir, `${stem}.%(ext)s`),
  ];
  if (cookiesFile) args.push('--cookies', cookiesFile);
  // A PO token from the optional burger-pot helper (bgutil-ytdlp-pot-provider).
  if (potUrl && POT_URL.test(potUrl)) args.push('--extractor-args', `youtubepot-bgutilhttp:base_url=${potUrl.replace(/\/$/, '')}`);
  args.push('--', `https://www.youtube.com/watch?v=${id}`);
  return args;
}

export async function downloadYouTube(id, outDir, { maxBytes, timeoutMs = 30 * 60 * 1000, cookiesFile, potUrl } = {}) {
  if (!/^[A-Za-z0-9_-]{11}$/.test(id)) throw new Error('invalid YouTube id');
  const stem = `yt-${id}-${Date.now()}`;
  const args = ytdlpArgs(id, outDir, stem, { maxBytes, cookiesFile, potUrl });
  try {
    await run(ytdlpBin(), args, { timeoutMs, env: { ...process.env, HOME: '/tmp', PYTHONDONTWRITEBYTECODE: '1' } });
  } catch (err) {
    await cleanup(outDir, stem);
    throw new Error(friendly(err));
  }
  const files = (await readdir(outDir)).filter((f) => f.startsWith(`${stem}.`) && !/\.(part|ytdl|temp)$/.test(f));
  if (!files.length) throw new Error('yt-dlp finished but no file was saved (larger than the upload limit?)');
  return join(outDir, files[0]);
}

async function cleanup(dir, stem) {
  const names = await readdir(dir).catch(() => []);
  await Promise.all(names.filter((n) => n.startsWith(stem)).map((n) => rm(join(dir, n), { force: true })));
}

/** Turns yt-dlp's errors into something an admin can act on. */
function friendly(err) {
  const text = String(err.stderr ?? err.message);
  if (/confirm you.?re not a bot|Sign in to confirm/i.test(text)) {
    return "YouTube blocked this server's IP address (\"confirm you're not a bot\"), not the video; set YTDLP_COOKIES_FILE (see README), try the burger-pot helper, or upload a copy";
  }
  if (/Private video|This video is private/i.test(text)) return 'the video is private';
  if (/Video unavailable|has been removed|does not exist|account associated with this video has been terminated/i.test(text)) {
    return 'the video is no longer available on YouTube';
  }
  if (/age|inappropriate for some users/i.test(text) && /confirm your age|age-restricted/i.test(text)) {
    return 'the video is age-restricted; set YTDLP_COOKIES_FILE (see README)';
  }
  if (/File is larger than max-filesize/i.test(text)) return 'the video is larger than MAX_UPLOAD_MB';
  if (/could not start/.test(err.message)) return 'yt-dlp is not installed in this image';
  const line = text.split('\n').map((l) => l.trim()).filter((l) => l.startsWith('ERROR')).pop() ?? err.message;
  return line.replace(/^ERROR:\s*(\[[^\]]+\]\s*)?/, '').slice(0, 300);
}
