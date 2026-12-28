import { readdir, rm, stat } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { loadConfig } from './config.mjs';
import { createPool, migrate } from './db.mjs';
import { toWebm } from './media.mjs';
import { parseSidecars, titleFromFile } from './sidecars.mjs';
import { INCOMING, mediaProblem } from './upload.mjs';
import { downloadYouTube } from './youtube-dl.mjs';
import { HttpError } from './validate.mjs';
import { extractZip } from './zip.mjs';

/*
 * The media worker. It uses the database as its queue:
 *   imports with status 'pending'  -> unpack ZIP / read sidecars, add clips
 *   uploads with status 'pending'  -> convert to WebM
 *   YouTube clips 'pending'        -> download (when YOUTUBE_DOWNLOAD is on), then WebM
 * One job at a time per worker; several workers can run side by side (SKIP LOCKED).
 * A failed job is retried a few times with a growing pause, unless the error is
 * permanent (the video is gone, the file isn't a video).
 */

export const CHANNEL = 'burger_jobs';
const MAX_ATTEMPTS = 3;
const MAX_REPORTED_ERRORS = 200;

class Permanent extends Error {}

const message = (err) => String(err?.message ?? err).slice(0, 500);
const isPermanent = (err) =>
  err instanceof Permanent ||
  /no longer available|private|age-restricted|no video stream|Invalid data|could not be opened|not a video|longer than|larger than|not installed/i.test(
    message(err),
  );

export function createWorker({ config, pool, log = console.log, download = downloadYouTube, convert = toWebm }) {
  const incoming = join(config.mediaDir, INCOMING);

  async function claimImport() {
    const { rows } = await pool.query(
      `UPDATE imports SET status = 'processing', updated_at = now()
       WHERE id = (SELECT id FROM imports WHERE status = 'pending' ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1)
       RETURNING *`,
    );
    return rows[0];
  }

  async function claimVideo() {
    const { rows } = await pool.query(
      `UPDATE videos SET status = 'processing', updated_at = now()
       WHERE id = (
         SELECT id FROM videos
         WHERE status = 'pending'
           AND (kind = 'upload' OR $1)
           AND updated_at <= now() - make_interval(mins => attempts * attempts * 2)
         ORDER BY (kind = 'upload') DESC, created_at
         FOR UPDATE SKIP LOCKED LIMIT 1)
       RETURNING *`,
      [config.youtubeDownload],
    );
    return rows[0];
  }

  /** Converts a claimed clip; records the result or the failure. */
  async function processVideo(video) {
    const output = join(config.mediaDir, `${video.id}.webm`);
    let source = null;
    try {
      if (video.kind === 'upload') {
        if (!video.incoming_file) throw new Permanent('the uploaded file is missing');
        source = join(incoming, video.incoming_file);
        await stat(source).catch(() => {
          throw new Permanent('the uploaded file is missing');
        });
      } else {
        log(`worker: downloading YouTube ${video.youtube_id}`);
        source = await download(video.youtube_id, incoming, { maxBytes: config.maxUploadBytes, cookiesFile: config.ytdlpCookiesFile, potUrl: config.ytdlpPotUrl });
      }
      log(`worker: converting ${video.kind} ${video.id}`);
      const result = await convert(source, output, { threads: config.workerThreads });
      const { rowCount } = await pool.query(
        `UPDATE videos SET status = 'ready', status_message = NULL, file_name = $2, mime = 'video/webm',
           size_bytes = $3, duration_s = $4, incoming_file = NULL, updated_at = now()
         WHERE id = $1`,
        [video.id, basename(output), result.size, result.duration],
      );
      if (!rowCount) await rm(output, { force: true }); // deleted while we worked
      await rm(source, { force: true });
      log(`worker: ${video.id} ready (${result.copied ? 'copied' : 'encoded'})`);
    } catch (err) {
      if (video.kind === 'youtube' && source) await rm(source, { force: true });
      const attempts = video.attempts + 1;
      const final = isPermanent(err) || attempts >= MAX_ATTEMPTS;
      await pool.query(
        `UPDATE videos SET status = $2, status_message = $3, attempts = $4, updated_at = now() WHERE id = $1`,
        [video.id, final ? 'failed' : 'pending', message(err), attempts],
      );
      log(`worker: ${video.id} ${final ? 'failed' : `will retry (attempt ${attempts})`}: ${message(err)}`);
    }
  }

  async function insertUpload(entry, file, imp) {
    const s = entry.source;
    await pool.query(
      `INSERT INTO videos (kind, title, visible, status, incoming_file, size_bytes, source_platform, source_url,
         source_title, source_channel, source_published, source_notes, created_by, import_id)
       VALUES ('upload', $1, $2, 'pending', $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
      [entry.title ?? titleFromFile(file.name), entry.visible ?? imp.visible, basename(file.path), file.size || null,
        s.source_platform, s.source_url, s.source_title, s.source_channel, s.source_published, s.source_notes,
        imp.created_by, imp.id],
    );
  }

  async function insertYouTube(entry, imp) {
    const s = entry.source;
    const { rowCount } = await pool.query(
      `INSERT INTO videos (kind, youtube_id, title, visible, status, source_platform, source_url, source_title,
         source_channel, source_published, source_notes, created_by, import_id)
       VALUES ('youtube', $1, $2, $3, $4, 'youtube', $5, $6, $7, $8, $9, $10, $11)
       ON CONFLICT (youtube_id) WHERE youtube_id IS NOT NULL DO NOTHING`,
      [entry.youtubeId, entry.title ?? s.source_title ?? `YouTube ${entry.youtubeId}`, entry.visible ?? imp.visible,
        config.youtubeDownload ? 'pending' : 'skipped', s.source_url ?? `https://www.youtube.com/watch?v=${entry.youtubeId}`,
        s.source_title, s.source_channel, s.source_published, s.source_notes, imp.created_by, imp.id],
    );
    if (!rowCount) throw new HttpError(409, 'already in the list');
  }

  /** Unpacks a ZIP (or reads a lone sidecar JSON) and adds its clips. */
  async function processImport(imp) {
    const path = join(incoming, imp.file_name);
    const errors = [];
    let added = 0;
    const report = (item, err) => errors.push({ item: String(item).slice(0, 255), error: message(err?.message ?? err) });
    try {
      let videos = [];
      let sidecars = [];
      if (imp.file_name.endsWith('.zip')) {
        const out = await extractZip(path, incoming, { maxFileBytes: config.maxUploadBytes, maxTotalBytes: config.maxImportBytes });
        ({ videos, sidecars } = out);
        out.skipped.forEach((s) => report(s.item, s.error));
      } else {
        const { readFile } = await import('node:fs/promises');
        sidecars = [{ name: imp.original_name || 'sidecars.json', text: await readFile(path, 'utf8') }];
      }

      // Match sidecar entries to videos: "file" against the path in the ZIP or the
      // bare file name (case-insensitive); per-video sidecars sit next to the video
      // as clip.mp4.json or clip.json.
      const key = (name) => name.toLowerCase();
      const stem = (name) => key(name).replace(/\.[^./]+$/, '');
      const byName = new Map();
      for (const v of videos) {
        byName.set(key(v.name), v);
        if (!byName.has(key(basename(v.name)))) byName.set(key(basename(v.name)), v);
      }
      const meta = new Map();
      const youtube = [];
      for (const sc of sidecars) {
        const scName = key(sc.name);
        const target = videos.find((v) => scName === `${key(v.name)}.json` || scName === `${stem(v.name)}.json`);
        let parsed;
        try {
          parsed = parseSidecars(sc.text, { fallbackFile: target?.name });
        } catch (err) {
          report(sc.name, err);
          continue;
        }
        parsed.errors.forEach((e) => report(`${sc.name}: ${e.item}`, e.error));
        for (const entry of parsed.entries) {
          if (entry.youtubeId) youtube.push(entry);
          else if (entry.file) {
            const video = byName.get(key(entry.file)) ?? byName.get(key(basename(entry.file)));
            if (!video) report(`${sc.name}: ${entry.file}`, imp.file_name.endsWith('.zip') ? 'no such file in the ZIP' : 'upload this sidecar inside a ZIP with its videos');
            else if (!meta.has(video) || target === video) meta.set(video, entry);
          } else report(sc.name, 'an entry needs "file" or "youtube"');
        }
      }

      for (const video of videos) {
        try {
          await insertUpload(meta.get(video) ?? { source: {} }, video, imp);
          added++;
        } catch (err) {
          await rm(video.path, { force: true });
          report(video.name, err);
        }
      }
      for (const entry of youtube) {
        try {
          await insertYouTube(entry, imp);
          added++;
        } catch (err) {
          report(`YouTube ${entry.youtubeId}`, err);
        }
      }
      if (!videos.length && !youtube.length && !errors.length) report(imp.original_name ?? 'import', 'no videos or YouTube links found');
      await pool.query(
        `UPDATE imports SET status = 'done', added = $2, errors = $3::jsonb, updated_at = now() WHERE id = $1`,
        [imp.id, added, JSON.stringify(errors.slice(0, MAX_REPORTED_ERRORS))],
      );
      log(`worker: import ${imp.id}: ${added} added, ${errors.length} problem(s)`);
      if (added) await pool.query(`SELECT pg_notify('${CHANNEL}', 'video')`);
    } catch (err) {
      report(imp.original_name ?? 'import', err);
      await pool.query(`UPDATE imports SET status = 'failed', added = $2, errors = $3::jsonb, updated_at = now() WHERE id = $1`, [
        imp.id, added, JSON.stringify(errors.slice(0, MAX_REPORTED_ERRORS)),
      ]);
      log(`worker: import ${imp.id} failed: ${message(err)}`);
    } finally {
      await rm(path, { force: true });
    }
  }

  /** Runs one job if there is one. Returns true when it did some work. */
  async function tick() {
    const imp = await claimImport();
    if (imp) {
      await processImport(imp);
      return true;
    }
    const video = await claimVideo();
    if (video) {
      await processVideo(video);
      return true;
    }
    return false;
  }

  /** After a restart: requeue interrupted work, drop half-written files, apply YOUTUBE_DOWNLOAD. */
  async function recover() {
    await pool.query(`UPDATE videos SET status = 'pending', updated_at = now() - interval '1 day' WHERE status = 'processing'`);
    await pool.query(`UPDATE imports SET status = 'pending' WHERE status = 'processing'`);
    if (config.youtubeDownload) {
      await pool.query(`UPDATE videos SET status = 'pending', attempts = 0 WHERE kind = 'youtube' AND status = 'skipped'`);
    } else {
      await pool.query(`UPDATE videos SET status = 'skipped' WHERE kind = 'youtube' AND status = 'pending'`);
    }
    const problem = await mediaProblem(config.mediaDir);
    if (problem) {
      log(`worker: ${problem}`);
      return;
    }
    const stale = [...(await readdir(incoming)), ...(await readdir(config.mediaDir))].filter(
      (n) => n.startsWith('.upload-') || n.endsWith('.part') || n.startsWith('yt-'),
    );
    for (const n of stale) {
      await rm(join(incoming, n), { force: true });
      await rm(join(config.mediaDir, n), { force: true });
    }
  }

  return { tick, recover, processVideo, processImport };
}

async function main() {
  const config = loadConfig();
  const pool = createPool(config.db);
  for (let attempt = 1; ; attempt++) {
    try {
      await migrate(pool); // the API usually got there first; this is a no-op then
      break;
    } catch (err) {
      if (attempt >= 30) throw err;
      console.log(`db: not ready (${err.message}); retrying`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  const worker = createWorker({ config, pool });
  await worker.recover();
  console.log(`worker: ready (YouTube downloads ${config.youtubeDownload ? 'on' : 'off'}, ${config.workerThreads} thread(s))`);

  let wake = () => {};
  const listener = await pool.connect();
  await listener.query(`LISTEN ${CHANNEL}`);
  listener.on('notification', () => wake());

  let stopping = false;
  const stop = () => {
    stopping = true;
    wake();
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
  while (!stopping) {
    let worked = false;
    try {
      worked = await worker.tick();
    } catch (err) {
      console.error('worker: error:', err.message);
    }
    if (!worked && !stopping) {
      await new Promise((resolve) => {
        wake = resolve;
        setTimeout(resolve, config.workerPollMs);
      });
    }
  }
  listener.release();
  await pool.end();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
