import { spawn } from 'node:child_process';
import { rename, rm, stat } from 'node:fs/promises';

/*
 * ffprobe / ffmpeg wrappers for the worker.
 *
 * Untrusted input: an uploaded "video" could be an HLS playlist or concat list that
 * makes ffmpeg read other files or fetch URLs. So inputs are only opened with
 * real video container demuxers (format whitelist) over the file protocol, and
 * every run has a time limit.
 */

const DEMUXERS = 'mov,mp4,m4a,3gp,3g2,mj2,matroska,webm,avi,ogg,mpeg,mpegts,flv,asf';
const SAFE_INPUT = ['-protocol_whitelist', 'file', '-format_whitelist', DEMUXERS];
const WEBM_VIDEO = new Set(['vp8', 'vp9', 'av1']);
const WEBM_AUDIO = new Set(['opus', 'vorbis']);

export const tools = {
  ffmpeg: process.env.FFMPEG_BIN || 'ffmpeg',
  ffprobe: process.env.FFPROBE_BIN || 'ffprobe',
};

/** Runs a command, collecting stdout and the tail of stderr. Rejects on non-zero exit or timeout. */
export function run(cmd, args, { timeoutMs = 60_000, maxOut = 4 * 1024 * 1024, env } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], env: env ?? process.env });
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => {
      if (out.length < maxOut) out += d;
    });
    child.stderr.on('data', (d) => {
      err = (err + d).slice(-4000);
    });
    const timer = setTimeout(() => child.kill('SIGKILL'), timeoutMs);
    child.on('error', (e) => {
      clearTimeout(timer);
      reject(new Error(`${cmd} could not start (${e.code ?? e.message})`));
    });
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      if (code === 0) resolve({ out, err });
      else {
        const why = signal === 'SIGKILL' ? 'took too long' : lastLine(err) || `exit code ${code}`;
        reject(Object.assign(new Error(`${cmd.split('/').pop()}: ${why}`), { stderr: err }));
      }
    });
  });
}

const lastLine = (text) =>
  text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .pop()
    ?.slice(0, 300) ?? '';

/** Probes a file. Returns { format, video: {codec,width,height}|null, audio: {codec}|null, duration }. */
export async function probe(file) {
  const { out } = await run(tools.ffprobe, [
    '-v', 'error', ...SAFE_INPUT, '-show_entries',
    'format=format_name,duration:stream=codec_type,codec_name,width,height',
    '-of', 'json', file,
  ], { timeoutMs: 60_000 });
  const data = JSON.parse(out);
  const streams = data.streams ?? [];
  const v = streams.find((s) => s.codec_type === 'video');
  const a = streams.find((s) => s.codec_type === 'audio');
  const duration = Number(data.format?.duration);
  return {
    format: String(data.format?.format_name ?? ''),
    video: v ? { codec: v.codec_name, width: v.width, height: v.height } : null,
    audio: a ? { codec: a.codec_name } : null,
    duration: Number.isFinite(duration) ? duration : null,
  };
}

/** Already WebM-ready: VP8/VP9/AV1 video with Opus/Vorbis (or no) audio. */
export const webmCompatible = (info) =>
  Boolean(info.video && WEBM_VIDEO.has(info.video.codec) && (!info.audio || WEBM_AUDIO.has(info.audio.codec)));

/**
 * Converts `input` to WebM at `output` (written to a temp name, renamed when done).
 * Compatible streams are copied (fast, no quality loss); anything else is encoded
 * to VP9 + Opus, scaled down to fit 1920x1080. Returns the probe of the result.
 */
export async function toWebm(input, output, { threads = 2, timeoutMs = 2 * 60 * 60 * 1000, crf = 32 } = {}) {
  const info = await probe(input);
  if (!info.video) throw new Error('the file has no video stream');
  if (info.duration !== null && info.duration > 6 * 60 * 60) throw new Error('the video is longer than 6 hours');
  const tmp = `${output}.part`;
  const common = ['-hide_banner', '-nostdin', '-y', '-v', 'error', ...SAFE_INPUT, '-i', input, '-map', '0:v:0', '-map', '0:a:0?', '-sn', '-dn', '-map_metadata', '-1'];
  const args = webmCompatible(info)
    ? [...common, '-c', 'copy', '-f', 'webm', tmp]
    : [
        ...common,
        '-vf', "scale='min(1920,iw)':'min(1080,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2",
        '-c:v', 'libvpx-vp9', '-crf', String(crf), '-b:v', '0', '-deadline', 'good', '-cpu-used', '4',
        '-row-mt', '1', '-threads', String(threads), '-pix_fmt', 'yuv420p',
        '-c:a', 'libopus', '-b:a', '128k', '-ac', '2',
        '-f', 'webm', tmp,
      ];
  try {
    await run(tools.ffmpeg, args, { timeoutMs });
    const result = await probe(tmp);
    if (!result.video) throw new Error('conversion produced no video');
    await rename(tmp, output);
    return { ...result, size: (await stat(output)).size, copied: webmCompatible(info) };
  } catch (err) {
    await rm(tmp, { force: true });
    throw err;
  }
}
