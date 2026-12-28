// Integration tests: the real app, real auth checks (against a stubbed auth server)
// and a real PostgreSQL. Needs TEST_DATABASE_URL pointing at a server where the
// user may create databases, e.g. postgres://postgres:pw@127.0.0.1:5432/postgres.
// A throwaway database is created and dropped for each run.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFile, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import pg from 'pg';
import { createAuth } from '../src/auth.mjs';
import { migrate, seed } from '../src/db.mjs';
import { probe } from '../src/media.mjs';
import { cleanPartialUploads, createApp } from '../src/server.mjs';
import { createWorker } from '../src/worker.mjs';
import yazl from 'yazl';

const url = process.env.TEST_DATABASE_URL;
const WEBM = new URL('../../e2e/fixtures/archived-clip.webm', import.meta.url).pathname;
const HAS_FFMPEG = (() => {
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
})();
let AVI = null;

function makeZip(files) {
  const zip = new yazl.ZipFile();
  for (const [name, data] of Object.entries(files)) zip.addBuffer(Buffer.from(data), name);
  zip.end();
  return new Promise((resolve, reject) => {
    const chunks = [];
    zip.outputStream.on('data', (c) => chunks.push(c)).on('end', () => resolve(Buffer.concat(chunks))).on('error', reject);
  });
}

/** Stands in for yt-dlp: "downloads" the WebM fixture, or fails like a removed video. */
async function fakeDownload(id, dir) {
  if (id === 'NoSuchVideo') throw new Error('the video is no longer available on YouTube');
  const path = join(dir, `yt-${id}-test.webm`);
  await copyFile(WEBM, path);
  return path;
}
const MP4 = (() => {
  const b = Buffer.alloc(4096, 0);
  b.writeUInt32BE(24, 0);
  b.write('ftypisom', 4, 'latin1');
  return b;
})();

const TOKENS = {
  'admin-token-aaaaaaaaaaaaaaaa': { id: '11111111-1111-4111-8111-111111111111', email: 'Admin@Example.com', email_confirmed_at: '2026-01-01' },
  'user-token-bbbbbbbbbbbbbbbbbb': { id: '22222222-2222-4222-8222-222222222222', email: 'someone@example.com', email_confirmed_at: '2026-01-01' },
  'unconfirmed-token-cccccccccccc': { id: '33333333-3333-4333-8333-333333333333', email: 'admin2@example.com', email_confirmed_at: null },
};

/** Stands in for the auth server's GET /user and for YouTube's oEmbed. */
async function fakeFetch(target, init = {}) {
  const u = new URL(String(target));
  if (u.hostname === 'auth.test') {
    const token = (init.headers?.Authorization ?? '').replace('Bearer ', '');
    const user = TOKENS[token];
    return user ? Response.json(user) : new Response('{}', { status: 401 });
  }
  if (u.hostname === 'www.youtube.com' && u.pathname === '/oembed') {
    const v = new URL(u.searchParams.get('url')).searchParams.get('v');
    if (v === 'NoSuchVideo') return new Response('Not Found', { status: 404 });
    return Response.json({ title: `Video ${v}`, author_name: 'Burger Channel' });
  }
  throw new Error(`unexpected fetch: ${u}`);
}

describe('API', { skip: !url && 'set TEST_DATABASE_URL to run the API integration tests' }, () => {
  const dbName = `burger_test_${process.pid}`;
  let admin, pool, server, base, mediaDir, worker;

  before(async () => {
    admin = new pg.Client({ connectionString: url });
    await admin.connect();
    await admin.query(`DROP DATABASE IF EXISTS ${dbName}`);
    await admin.query(`CREATE DATABASE ${dbName}`);
    const dbUrl = new URL(url);
    dbUrl.pathname = `/${dbName}`;
    pool = new pg.Pool({ connectionString: dbUrl.href, max: 4 });
    await migrate(pool);
    mediaDir = await mkdtemp(join(tmpdir(), 'burger-media-'));
    const seedFile = join(mediaDir, '..', `seed-${process.pid}.json`);
    await writeFile(seedFile, JSON.stringify([{ id: 'qlCGh33eIFQ', title: 'Seeded' }, { id: 'bad', title: 'skipped' }]));
    assert.equal(await seed(pool, seedFile), 1);
    assert.equal(await seed(pool, seedFile), 0, 'seeds only an empty library');
    await rm(seedFile);
    await pool.query("INSERT INTO admins (email) VALUES ('admin@example.com'), ('admin2@example.com')");
    if (HAS_FFMPEG) {
      AVI = join(mediaDir, '..', `sample-${process.pid}.avi`);
      execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=320x180:rate=15', '-f', 'lavfi', '-i', 'sine=f=440',
        '-t', '1', '-c:v', 'mpeg4', '-q:v', '10', '-c:a', 'mp2', AVI]);
    }
    const config = { mediaDir, maxUploadBytes: 1024 * 1024, maxImportBytes: 4 * 1024 * 1024, youtubeDownload: true, workerThreads: 2 };
    worker = createWorker({ config, pool, log: () => {}, download: fakeDownload });
    await worker.recover();
    // Keep the seeded clip out of the download queue so each test sees only its own files.
    await pool.query("UPDATE videos SET status = 'skipped' WHERE created_by = 'seed'");
    const auth = createAuth({ authUrl: 'http://auth.test', pool, fetchImpl: fakeFetch });
    server = createServer(createApp({ config, pool, auth, fetchImpl: fakeFetch }));
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    await new Promise((r) => server?.close(r));
    await pool?.end();
    await admin?.query(`DROP DATABASE IF EXISTS ${dbName}`);
    await admin?.end();
    if (mediaDir) await rm(mediaDir, { recursive: true, force: true });
    if (AVI) await rm(AVI, { force: true });
  });

  const call = (path, { token = 'admin-token-aaaaaaaaaaaaaaaa', method = 'GET', json, body, headers = {} } = {}) =>
    fetch(base + path, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: json !== undefined ? JSON.stringify(json) : body,
    });

  const upload = (fields, file, name = 'clip.mp4', token) => {
    const form = new FormData();
    for (const [k, v] of Object.entries(fields)) form.append(k, v);
    if (file) form.append('file', new Blob([file]), name);
    return call('/login/api/uploads', { method: 'POST', body: form, token });
  };

  /** Runs the worker until the queue is empty. */
  const drain = async () => {
    for (let i = 0; i < 50 && (await worker.tick()); i++);
  };
  const files = async (dir) => (await readdir(dir, { withFileTypes: true })).filter((d) => d.isFile()).map((d) => d.name).sort();
  const media = () => files(mediaDir);
  const incoming = () => files(join(mediaDir, 'incoming'));

  test('health and the public playlist', async () => {
    assert.equal((await call('/api/health', { token: null })).status, 200);
    const res = await call('/api/videos', { token: null });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    const { videos } = await res.json();
    assert.deepEqual(videos.map((v) => [v.kind, v.youtubeId, v.title]), [['youtube', 'qlCGh33eIFQ', 'Seeded']]);
    assert.equal(videos[0].visible, undefined, 'admin-only fields stay private');
    assert.equal((await call('/api/videos', { token: null, method: 'POST', json: {} })).status, 405);
  });

  test('admin routes need a confirmed admin', async () => {
    assert.equal((await call('/login/api/me', { token: null })).status, 401);
    assert.equal((await call('/login/api/me', { token: 'not-a-real-token-at-all-xx' })).status, 401);
    assert.equal((await call('/login/api/me', { token: 'user-token-bbbbbbbbbbbbbbbbbb' })).status, 403);
    assert.equal((await call('/login/api/me', { token: 'unconfirmed-token-cccccccccccc' })).status, 403);
    const me = await call('/login/api/me');
    assert.equal(me.status, 200);
    assert.deepEqual(await me.json(), { email: 'admin@example.com', admin: true });
    // Writes are refused too, before anything is read from the body.
    assert.equal((await upload({ title: 'x' }, MP4, 'a.mp4', 'user-token-bbbbbbbbbbbbbbbbbb')).status, 403);
    assert.deepEqual(await media(), []);
  });

  test('adds YouTube videos, filling in the title and channel', async () => {
    const res = await call('/login/api/videos', { method: 'POST', json: { youtube: 'https://youtu.be/dQw4w9WgXcQ' } });
    assert.equal(res.status, 201);
    const { video } = await res.json();
    assert.equal(video.title, 'Video dQw4w9WgXcQ');
    assert.equal(video.source.channel, 'Burger Channel');
    assert.equal(video.source.platform, 'youtube');
    assert.equal(video.createdBy, 'admin@example.com');

    const dupe = await call('/login/api/videos', { method: 'POST', json: { youtube: 'dQw4w9WgXcQ', title: 'again' } });
    assert.equal(dupe.status, 409);
    assert.equal((await call('/login/api/videos', { method: 'POST', json: { youtube: 'https://evil.example/x' } })).status, 400);
    const lookup = await call(`/login/api/youtube/lookup?url=${encodeURIComponent('https://www.youtube.com/shorts/NoSuchVideo')}`);
    assert.deepEqual(await lookup.json(), { id: 'NoSuchVideo', exists: false });
  });

  test('rejects malformed requests', async () => {
    assert.equal((await call('/login/api/videos', { method: 'POST', body: 'youtube=x', headers: { 'Content-Type': 'text/plain' } })).status, 415);
    assert.equal((await call('/login/api/videos', { method: 'POST', body: '{', headers: { 'Content-Type': 'application/json' } })).status, 400);
    assert.equal((await call('/login/api/videos', { method: 'POST', json: { youtube: 'x'.repeat(20000) } })).status, 413);
    assert.equal((await call('/login/api/videos/not-a-uuid', { method: 'DELETE' })).status, 404);
    assert.equal((await call('/login/api/videos/0b0e7a52-3f1e-4c1a-9a43-6d6c0f9b1a2e', { method: 'DELETE' })).status, 404);
    assert.equal((await call('/login/api/nope')).status, 404);
  });

  test('uploads: accepted types only, within the size limit, nothing left behind', async () => {
    const html = Buffer.from('<html><script>alert(1)</script></html>'.padEnd(600, ' '));
    assert.equal((await upload({ title: 'fake' }, html, 'fake.mp4')).status, 415);
    assert.equal((await upload({ title: 'big' }, Buffer.concat([MP4, Buffer.alloc(1100 * 1024)]))).status, 413);
    assert.equal((await upload({ title: 'empty' }, Buffer.alloc(0))).status, 400);
    assert.equal((await upload({ title: 'no file' }, null)).status, 400);
    assert.equal((await upload({ title: 'x', source_url: 'javascript:alert(1)' }, MP4)).status, 400);
    assert.equal((await upload({}, Buffer.from(`{"videos":[${'"x",'.repeat(300_000)}"x"]}`), 'big.json')).status, 413);
    assert.deepEqual(await media(), [], 'failed uploads leave no files');
    assert.deepEqual(await incoming(), []);

    const res = await upload(
      {
        title: 'Lost borgir',
        source_platform: 'youtube',
        source_url: 'https://www.youtube.com/watch?v=AAAAAAAAAAA',
        source_channel: 'Burger Archive',
        source_published: '2019-05-04',
        source_notes: 'Deleted in 2023.',
      },
      await readFile(WEBM),
      '../../evil name.webm',
    );
    assert.equal(res.status, 201);
    const { video } = await res.json();
    assert.equal(video.status, 'pending', 'waits for the worker');
    assert.equal(video.src, undefined, 'not playable until converted');
    const [stored] = await incoming();
    assert.match(stored, /^[0-9a-f-]{36}\.webm$/, 'stored under a random name, never the given one');
    const mode = (await stat(join(mediaDir, 'incoming', stored))).mode & 0o777;
    assert.equal(mode & 0o022, 0, 'not group/world writable');
    let pub = (await (await call('/api/videos', { token: null })).json()).videos;
    assert.ok(!pub.some((v) => v.id === video.id), 'unconverted uploads stay off the public list');

    // The worker converts it (WebM in, so the streams are copied).
    await drain();
    pub = (await (await call('/api/videos', { token: null })).json()).videos;
    const ready = pub.find((v) => v.id === video.id);
    assert.equal(ready.src, `uploads/${video.id}.webm`);
    assert.equal(ready.mime, 'video/webm');
    assert.deepEqual(ready.source, {
      platform: 'youtube',
      url: 'https://www.youtube.com/watch?v=AAAAAAAAAAA',
      title: null,
      channel: 'Burger Archive',
      published: '2019-05-04',
      notes: 'Deleted in 2023.',
    });
    assert.ok((await media()).includes(`${video.id}.webm`));
    assert.deepEqual(await incoming(), [], 'the original is removed after conversion');
    await call(`/login/api/videos/${video.id}`, { method: 'DELETE' });
    assert.ok(!(await media()).includes(`${video.id}.webm`), 'deleting removes the file');
  });

  test('converts other formats to WebM and titles them from the file name', { skip: !HAS_FFMPEG && 'ffmpeg not installed' }, async () => {
    const res = await upload({}, await readFile(AVI), 'my_burger clip.avi');
    assert.equal(res.status, 201);
    const { video } = await res.json();
    assert.equal(video.title, 'my burger clip');
    await drain();
    const row = (await pool.query('SELECT * FROM videos WHERE id = $1', [video.id])).rows[0];
    assert.equal(row.status, 'ready', row.status_message);
    assert.equal(row.mime, 'video/webm');
    const info = await probe(join(mediaDir, row.file_name));
    assert.equal(info.video.codec, 'vp9');
    assert.equal(info.audio.codec, 'opus');
    await call(`/login/api/videos/${video.id}`, { method: 'DELETE' });
  });

  test('a broken "video" fails for good, and can be retried', async () => {
    const res = await upload({ title: 'broken' }, MP4, 'broken.mp4'); // header only: not decodable
    const { video } = await res.json();
    await drain();
    let row = (await pool.query('SELECT * FROM videos WHERE id = $1', [video.id])).rows[0];
    assert.equal(row.status, 'failed', 'permanent: no retries for a file that is not a video');
    assert.ok(row.status_message);
    const list = (await (await call('/login/api/videos')).json()).videos;
    assert.equal(list.find((v) => v.id === video.id).statusMessage, row.status_message);
    const retry = await call(`/login/api/videos/${video.id}`, { method: 'PATCH', json: { retry: true } });
    assert.equal(retry.status, 200);
    row = (await pool.query('SELECT * FROM videos WHERE id = $1', [video.id])).rows[0];
    assert.equal(row.status, 'pending');
    assert.equal((await call(`/login/api/videos/${video.id}`, { method: 'DELETE' })).status, 204);
    assert.deepEqual(await incoming(), [], 'deleting removes the waiting original too');
    assert.equal(await worker.tick(), false, 'nothing left to do');
  });

  test('YouTube clips are downloaded and then served locally; gone ones keep the embed', async () => {
    const add = await call('/login/api/videos', { method: 'POST', json: { youtube: 'https://youtu.be/bbbbbbbbbbb', title: 'Local copy' } });
    const { video } = await add.json();
    assert.equal(video.status, 'pending');
    let pub = (await (await call('/api/videos', { token: null })).json()).videos.find((v) => v.id === video.id);
    assert.equal(pub.youtubeId, 'bbbbbbbbbbb');
    assert.equal(pub.src, undefined, 'plays from the embed until downloaded');
    await drain();
    pub = (await (await call('/api/videos', { token: null })).json()).videos.find((v) => v.id === video.id);
    assert.equal(pub.src, `uploads/${video.id}.webm`, 'then from this server');
    assert.equal(pub.youtubeId, 'bbbbbbbbbbb');

    const gone = await (await call('/login/api/videos', { method: 'POST', json: { youtube: 'NoSuchVideo', title: 'Gone' } })).json();
    await drain();
    const row = (await pool.query('SELECT * FROM videos WHERE id = $1', [gone.video.id])).rows[0];
    assert.equal(row.status, 'failed');
    assert.match(row.status_message, /no longer available/);
    pub = (await (await call('/api/videos', { token: null })).json()).videos.find((v) => v.id === gone.video.id);
    assert.ok(pub && !pub.src, 'still listed, playing from the embed');
    for (const id of [video.id, gone.video.id]) await call(`/login/api/videos/${id}`, { method: 'DELETE' });
  });

  test('ZIP imports with sidecars.json, per-file sidecars and YouTube links', async () => {
    const zip = await makeZip({
      'sidecars.json': JSON.stringify({
        videos: [
          { file: 'clips/one.webm', title: 'From the manifest', source: { platform: 'youtube', url: 'https://www.youtube.com/watch?v=CCCCCCCCCCC', channel: 'Archive' } },
          { file: 'missing.mp4', title: 'Not in the ZIP' },
          { youtube: 'https://www.youtube.com/watch?v=ddddddddddd', title: 'A link', visible: false },
          { file: 'clips/one.webm', youtube: 'x' },
        ],
      }),
      'clips/one.webm': await readFile(WEBM),
      'two.webm': await readFile(WEBM),
      'two.json': JSON.stringify({ title: 'From its own sidecar', source: { platform: 'tiktok', notes: 'per-file' } }),
      'three_untitled.webm': await readFile(WEBM),
      'readme.txt': 'hello',
      '__MACOSX/._one.webm': 'junk',
      '.DS_Store': 'junk',
    });
    const res = await upload({}, zip, 'batch.zip');
    assert.equal(res.status, 202);
    const { import: imp } = await res.json();
    assert.equal(imp.status, 'pending');
    assert.equal((await incoming()).length, 1, 'stored for the worker');

    await worker.tick(); // imports come first
    const imports = (await (await call('/login/api/imports')).json()).imports;
    const done = imports.find((i) => i.id === imp.id);
    assert.equal(done.status, 'done');
    assert.equal(done.added, 4);
    const problems = done.errors.map((e) => e.item).join(' | ');
    assert.match(problems, /missing\.mp4/);
    assert.match(problems, /readme\.txt/);
    assert.match(problems, /entry 4|clips\/one\.webm/);
    assert.doesNotMatch(problems, /MACOSX|DS_Store/, 'metadata files are skipped silently');

    const rows = (await pool.query('SELECT * FROM videos WHERE import_id = $1 ORDER BY title', [imp.id])).rows;
    const byTitle = Object.fromEntries(rows.map((r) => [r.title, r]));
    assert.equal(byTitle['From the manifest'].source_channel, 'Archive');
    assert.equal(byTitle['From the manifest'].source_platform, 'youtube');
    assert.equal(byTitle['From its own sidecar'].source_platform, 'tiktok');
    assert.equal(byTitle['three untitled'].kind, 'upload');
    assert.equal(byTitle['A link'].youtube_id, 'ddddddddddd');
    assert.equal(byTitle['A link'].visible, false);

    await drain(); // convert and download everything
    const states = (await pool.query('SELECT status FROM videos WHERE import_id = $1', [imp.id])).rows.map((r) => r.status);
    assert.deepEqual([...new Set(states)], ['ready']);
    assert.ok(!(await incoming()).length, 'nothing left in incoming/');
    const names = (await pool.query('SELECT file_name FROM videos WHERE import_id = $1', [imp.id])).rows.map((r) => r.file_name);
    for (const r of rows) await call(`/login/api/videos/${r.id}`, { method: 'DELETE' });
    const left = await media();
    assert.ok(names.every((n) => !left.includes(n)), 'deleting removes the files');
  });

  test('ZIP safety: limits and damaged files', async () => {
    // Each video is capped at MAX_UPLOAD_MB (1 MB here) even though the ZIP itself is tiny.
    const bomb = await makeZip({ 'big.mp4': Buffer.alloc(3 * 1024 * 1024) });
    const res = await upload({}, bomb, 'bomb.zip');
    assert.equal(res.status, 202);
    const { import: imp } = await res.json();
    await worker.tick();
    const done = (await (await call('/login/api/imports')).json()).imports.find((i) => i.id === imp.id);
    assert.equal(done.added, 0);
    assert.match(JSON.stringify(done.errors), /larger than/);

    const broken = Buffer.concat([Buffer.from('PK\x03\x04', 'latin1'), Buffer.alloc(600, 7)]);
    const { import: imp2 } = await (await upload({}, broken, 'broken.zip')).json();
    await worker.tick();
    const failed = (await (await call('/login/api/imports')).json()).imports.find((i) => i.id === imp2.id);
    assert.equal(failed.status, 'failed');
    assert.deepEqual(await incoming(), []);
  });

  test('a sidecar .json on its own adds YouTube links', async () => {
    const json = Buffer.from(JSON.stringify([{ youtube: 'eeeeeeeeeee', title: 'Bulk link' }, { file: 'x.mp4' }, { youtube: 'eeeeeeeeeee' }]));
    const { import: imp } = await (await upload({ visible: 'false' }, json, 'links.json')).json();
    await worker.tick();
    const done = (await (await call('/login/api/imports')).json()).imports.find((i) => i.id === imp.id);
    assert.equal(done.added, 1);
    assert.match(JSON.stringify(done.errors), /inside a ZIP/);
    assert.match(JSON.stringify(done.errors), /already in the list/);
    const row = (await pool.query("SELECT * FROM videos WHERE youtube_id = 'eeeeeeeeeee'")).rows[0];
    assert.equal(row.visible, false, 'the import form\'s "show on the site" applies');
    await call(`/login/api/videos/${row.id}`, { method: 'DELETE' });
  });

  test('hide, edit and delete', async () => {
    const list = (await (await call('/login/api/videos')).json()).videos;
    const clip = list.find((v) => v.kind === 'youtube');
    const hide = await call(`/login/api/videos/${clip.id}`, { method: 'PATCH', json: { visible: false, source_notes: '' } });
    assert.equal(hide.status, 200);
    const hidden = (await hide.json()).video;
    assert.equal(hidden.visible, false);
    assert.equal(hidden.source.notes, null, 'an empty field clears it');
    const pub = (await (await call('/api/videos', { token: null })).json()).videos;
    assert.ok(!pub.some((v) => v.id === clip.id), 'hidden clips leave the public list');
    assert.equal((await call(`/login/api/videos/${clip.id}`, { method: 'PATCH', json: {} })).status, 400);
    assert.equal((await call(`/login/api/videos/${clip.id}`, { method: 'PATCH', json: { title: '<b>' } })).status, 400);
    assert.equal((await call(`/login/api/videos/${clip.id}`, { method: 'PATCH', json: { retry: true } })).status, 409);
    assert.equal((await call(`/login/api/videos/${clip.id}`, { method: 'DELETE' })).status, 204);
    assert.equal((await call(`/login/api/videos/${clip.id}`, { method: 'DELETE' })).status, 404);
  });

  test('cleans up unfinished uploads', async () => {
    await writeFile(join(mediaDir, '.upload-0b0e7a52-3f1e-4c1a-9a43-6d6c0f9b1a2e'), 'partial');
    await writeFile(join(mediaDir, 'incoming', '.upload-1b0e7a52-3f1e-4c1a-9a43-6d6c0f9b1a2e'), 'partial');
    assert.equal(await cleanPartialUploads(mediaDir), 2);
    assert.ok(![...(await media()), ...(await incoming())].some((n) => n.startsWith('.upload-')));
  });
});
