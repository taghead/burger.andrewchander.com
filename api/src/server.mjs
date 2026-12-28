import { mkdir, readdir, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { createAuth } from './auth.mjs';
import { loadConfig } from './config.mjs';
import { PUBLIC_WHERE, createPool, migrate, seed, toClip, toImport } from './db.mjs';
import { titleFromFile } from './sidecars.mjs';
import { CHANNEL } from './worker.mjs';
import { INCOMING, mediaProblem, receiveUpload } from './upload.mjs';
import { HttpError, bool, isUuid, parseYouTubeId, sourceFields, title } from './validate.mjs';

/** Looks up a YouTube video's title and channel (best effort, never throws). */
export async function youtubeInfo(id, fetchImpl = fetch) {
  try {
    const url = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`;
    const res = await fetchImpl(url, { signal: AbortSignal.timeout(5000) });
    if (res.status === 401 || res.status === 403) return { id, embeddable: false };
    if (res.status === 404) return { id, exists: false };
    if (!res.ok) return { id };
    const data = await res.json();
    return {
      id,
      title: typeof data.title === 'string' ? data.title.slice(0, 200) : null,
      channel: typeof data.author_name === 'string' ? data.author_name.slice(0, 200) : null,
      embeddable: true,
    };
  } catch {
    return { id };
  }
}

async function readJson(req, limit = 16 * 1024) {
  if (!(req.headers['content-type'] ?? '').startsWith('application/json')) throw new HttpError(415, 'send JSON');
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new HttpError(413, 'request too large');
    chunks.push(chunk);
  }
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error();
    return value;
  } catch {
    throw new HttpError(400, 'malformed JSON');
  }
}

function send(res, status, body, { cache = 'no-store' } = {}) {
  const data = body === undefined ? '' : JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(data),
    'Cache-Control': cache,
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(data);
}

const SELECT = 'SELECT * FROM videos';
const EDITABLE = ['title', 'visible', 'source_platform', 'source_url', 'source_title', 'source_channel', 'source_published', 'source_notes'];

export function createApp({ config, pool, auth, fetchImpl = fetch }) {
  /** Wakes the worker straight away (it also polls, so a lost notification only delays). */
  const notify = () => pool.query(`SELECT pg_notify('${CHANNEL}', 'job')`).catch(() => {});

  async function route(req, res) {
    const url = new URL(req.url, 'http://api.internal');
    const path = url.pathname.replace(/\/+$/, '') || '/';
    const method = req.method;

    // ---------- public ----------
    if (path === '/api/health' && method === 'GET') {
      await pool.query('SELECT 1');
      return send(res, 200, { ok: true });
    }
    if (path === '/api/videos' && method === 'GET') {
      const { rows } = await pool.query(`${SELECT} WHERE ${PUBLIC_WHERE} ORDER BY created_at, id`);
      return send(res, 200, { videos: rows.map((r) => toClip(r)) }, { cache: 'no-cache' });
    }
    if (path.startsWith('/api/')) throw new HttpError(path === '/api/videos' ? 405 : 404, 'not found');

    // ---------- admin (everything under /login/api requires an admin) ----------
    if (!path.startsWith('/login/api/')) throw new HttpError(404, 'not found');
    const admin = await auth.requireAdmin(req);

    if (path === '/login/api/me' && method === 'GET') return send(res, 200, { email: admin.email, admin: true });

    if (path === '/login/api/videos' && method === 'GET') {
      const { rows } = await pool.query(`${SELECT} ORDER BY created_at DESC, id`);
      return send(res, 200, { videos: rows.map((r) => toClip(r, { admin: true })) });
    }

    if (path === '/login/api/youtube/lookup' && method === 'GET') {
      const id = parseYouTubeId(url.searchParams.get('url') ?? '');
      if (!id) throw new HttpError(400, "that doesn't look like a YouTube link or video id");
      return send(res, 200, await youtubeInfo(id, fetchImpl));
    }

    if (path === '/login/api/videos' && method === 'POST') {
      const body = await readJson(req);
      const id = parseYouTubeId(body.youtube ?? '');
      if (!id) throw new HttpError(400, "that doesn't look like a YouTube link or video id");
      const dupe = await pool.query('SELECT 1 FROM videos WHERE youtube_id = $1', [id]);
      if (dupe.rowCount) throw new HttpError(409, 'that YouTube video is already in the list');
      let name = title(body.title, false);
      const src = sourceFields(body);
      if (!name || !src.source_channel) {
        const info = await youtubeInfo(id, fetchImpl);
        name ??= info.title ?? null;
        src.source_channel ??= info.channel ?? null;
        src.source_title ??= info.title ?? null;
      }
      if (!name) throw new HttpError(400, "couldn't fetch the title from YouTube; please type one");
      try {
        const { rows } = await pool.query(
          `INSERT INTO videos (kind, youtube_id, title, visible, status, source_platform, source_url, source_title,
             source_channel, source_published, source_notes, created_by)
           VALUES ('youtube', $1, $2, $3, $4, 'youtube', $5, $6, $7, $8, $9, $10) RETURNING *`,
          [id, name, bool(body.visible, true), config.youtubeDownload ? 'pending' : 'skipped',
            src.source_url ?? `https://www.youtube.com/watch?v=${id}`,
            src.source_title, src.source_channel, src.source_published, src.source_notes, admin.email],
        );
        await notify();
        return send(res, 201, { video: toClip(rows[0], { admin: true }) });
      } catch (err) {
        if (err.code === '23505') throw new HttpError(409, 'that YouTube video is already in the list');
        throw err;
      }
    }

    if (path === '/login/api/uploads' && method === 'POST') {
      const { fields, file } = await receiveUpload(req, { mediaDir: config.mediaDir, maxBytes: config.maxUploadBytes });
      const saved = join(config.mediaDir, INCOMING, file.name);
      try {
        if (file.type === 'video') {
          // Converted to WebM by the worker; shown on the site once it's ready.
          const name = title(fields.title, false) ?? titleFromFile(file.originalName ?? 'Untitled clip');
          const src = sourceFields(fields);
          const { rows } = await pool.query(
            `INSERT INTO videos (kind, status, incoming_file, size_bytes, title, visible, source_platform, source_url,
               source_title, source_channel, source_published, source_notes, created_by)
             VALUES ('upload', 'pending', $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING *`,
            [file.name, file.size, name, bool(fields.visible, true), src.source_platform, src.source_url,
              src.source_title, src.source_channel, src.source_published, src.source_notes, admin.email],
          );
          await notify();
          return send(res, 201, { video: toClip(rows[0], { admin: true }) });
        }
        // A ZIP of videos (with optional sidecars) or a sidecar JSON on its own: unpacked by the worker.
        const { rows } = await pool.query(
          `INSERT INTO imports (file_name, original_name, visible, created_by) VALUES ($1, $2, $3, $4) RETURNING *`,
          [file.name, file.originalName, bool(fields.visible, true), admin.email],
        );
        await notify();
        return send(res, 202, { import: toImport(rows[0]) });
      } catch (err) {
        await rm(saved, { force: true });
        throw err;
      }
    }

    if (path === '/login/api/imports' && method === 'GET') {
      const { rows } = await pool.query('SELECT * FROM imports ORDER BY created_at DESC LIMIT 20');
      return send(res, 200, { imports: rows.map(toImport) });
    }

    const m = path.match(/^\/login\/api\/videos\/([^/]+)$/);
    if (m) {
      if (!isUuid(m[1])) throw new HttpError(404, 'no such video');
      if (method === 'PATCH') {
        const body = await readJson(req);
        if (body.retry === true) {
          // Try a failed conversion / download again.
          const { rows } = await pool.query(
            `UPDATE videos SET status = 'pending', attempts = 0, status_message = NULL, updated_at = now() - interval '1 day'
             WHERE id = $1 AND status IN ('failed', 'skipped') RETURNING *`,
            [m[1]],
          );
          if (!rows[0]) throw new HttpError(409, 'only a failed clip can be retried');
          await notify();
          return send(res, 200, { video: toClip(rows[0], { admin: true }) });
        }
        const updates = {};
        if ('title' in body) updates.title = title(body.title);
        if ('visible' in body) updates.visible = bool(body.visible, true);
        const src = sourceFields(body);
        for (const k of EDITABLE.filter((k) => k.startsWith('source_'))) if (k in body) updates[k] = src[k];
        const keys = Object.keys(updates);
        if (!keys.length) throw new HttpError(400, 'nothing to change');
        const sets = keys.map((k, i) => `${k} = $${i + 2}`).join(', ');
        const { rows } = await pool.query(`UPDATE videos SET ${sets} WHERE id = $1 RETURNING *`, [m[1], ...keys.map((k) => updates[k])]);
        if (!rows[0]) throw new HttpError(404, 'no such video');
        return send(res, 200, { video: toClip(rows[0], { admin: true }) });
      }
      if (method === 'DELETE') {
        const { rows } = await pool.query('DELETE FROM videos WHERE id = $1 RETURNING file_name, incoming_file', [m[1]]);
        if (!rows[0]) throw new HttpError(404, 'no such video');
        if (rows[0].file_name) await rm(join(config.mediaDir, rows[0].file_name), { force: true });
        if (rows[0].incoming_file) await rm(join(config.mediaDir, INCOMING, rows[0].incoming_file), { force: true });
        res.writeHead(204, { 'Cache-Control': 'no-store' }).end();
        return;
      }
      throw new HttpError(405, 'method not allowed');
    }

    throw new HttpError(404, 'not found');
  }

  return async function handler(req, res) {
    try {
      await route(req, res);
    } catch (err) {
      const status = err instanceof HttpError ? err.status : 500;
      if (status === 500) console.error(`${req.method} ${req.url}:`, err);
      if (!res.headersSent) send(res, status, { error: status === 500 ? 'something went wrong' : err.message });
      else res.destroy();
    }
  };
}

/** Removes half-written uploads left behind if the API stopped mid-upload. */
export async function cleanPartialUploads(mediaDir) {
  let removed = 0;
  for (const dir of [mediaDir, join(mediaDir, INCOMING)]) {
    const partial = (await readdir(dir).catch(() => [])).filter((n) => n.startsWith('.upload-'));
    await Promise.all(partial.map((n) => rm(join(dir, n), { force: true })));
    removed += partial.length;
  }
  return removed;
}

async function main() {
  const config = loadConfig();
  await mkdir(config.mediaDir, { recursive: true }).catch(() => {});
  const problem = await mediaProblem(config.mediaDir);
  if (problem) console.error(`api: ${problem}`);
  const removed = await cleanPartialUploads(config.mediaDir);
  if (removed) console.log(`api: removed ${removed} unfinished upload(s)`);
  const pool = createPool(config.db);
  for (let attempt = 1; ; attempt++) {
    try {
      await migrate(pool);
      break;
    } catch (err) {
      if (attempt >= 30) throw err;
      console.log(`db: not ready (${err.message}); retrying`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  await seed(pool, config.seedFile);
  const auth = createAuth({ authUrl: config.authUrl, authApiKey: config.authApiKey, pool });
  const server = createServer(createApp({ config, pool, auth }));
  server.requestTimeout = 0; // large uploads; nginx enforces its own timeouts
  server.headersTimeout = 30_000;
  server.listen(config.port, () => console.log(`api: listening on ${config.port}${config.authUrl ? '' : ' (admin disabled: no AUTH_URL)'}`));
  const stop = () => server.close(() => pool.end().then(() => process.exit(0)));
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
