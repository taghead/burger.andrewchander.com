// Integration tests: the real app, real auth checks (against a stubbed auth server)
// and a real PostgreSQL. Needs TEST_DATABASE_URL pointing at a server where the
// user may create databases, e.g. postgres://postgres:pw@127.0.0.1:5432/postgres.
// A throwaway database is created and dropped for each run.
import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import pg from 'pg';
import { createAuth } from '../src/auth.mjs';
import { migrate, seed } from '../src/db.mjs';
import { cleanPartialUploads, createApp } from '../src/server.mjs';

const url = process.env.TEST_DATABASE_URL;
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
  let admin, pool, server, base, mediaDir;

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
    const config = { mediaDir, maxUploadBytes: 64 * 1024 };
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

  const media = async () => (await readdir(mediaDir)).sort();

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

  test('uploads: real videos only, within the size limit, nothing left behind', async () => {
    const html = Buffer.from('<html><script>alert(1)</script></html>'.padEnd(200, ' '));
    assert.equal((await upload({ title: 'fake' }, html, 'fake.mp4')).status, 415);
    assert.equal((await upload({ title: 'big' }, Buffer.concat([MP4, Buffer.alloc(80 * 1024)]))).status, 413);
    assert.equal((await upload({ title: 'empty' }, Buffer.alloc(0))).status, 400);
    assert.equal((await upload({ title: 'no file' }, null)).status, 400);
    assert.equal((await upload({}, MP4)).status, 400, 'a title is required');
    assert.equal((await upload({ title: 'x', source_url: 'javascript:alert(1)' }, MP4)).status, 400);
    assert.deepEqual(await media(), [], 'failed uploads leave no files');

    const res = await upload(
      {
        title: 'Lost borgir',
        source_platform: 'youtube',
        source_url: 'https://www.youtube.com/watch?v=AAAAAAAAAAA',
        source_channel: 'Burger Archive',
        source_published: '2019-05-04',
        source_notes: 'Deleted in 2023.',
      },
      MP4,
      '../../evil name.mp4',
    );
    assert.equal(res.status, 201);
    const { video } = await res.json();
    assert.match(video.src, /^uploads\/[0-9a-f-]{36}\.mp4$/, 'stored under a random name, never the given one');
    assert.equal(video.mime, 'video/mp4');
    assert.equal(video.sizeBytes, MP4.length);
    assert.deepEqual(await media(), [video.src.slice('uploads/'.length)]);
    const mode = (await stat(join(mediaDir, video.src.slice(8)))).mode & 0o777;
    assert.equal(mode & 0o022, 0, 'not group/world writable');

    const pub = (await (await call('/api/videos', { token: null })).json()).videos.find((v) => v.id === video.id);
    assert.deepEqual(pub.source, {
      platform: 'youtube',
      url: 'https://www.youtube.com/watch?v=AAAAAAAAAAA',
      title: null,
      channel: 'Burger Archive',
      published: '2019-05-04',
      notes: 'Deleted in 2023.',
    });
  });

  test('hide, edit and delete', async () => {
    const list = (await (await call('/login/api/videos')).json()).videos;
    const up = list.find((v) => v.kind === 'upload');
    const hide = await call(`/login/api/videos/${up.id}`, { method: 'PATCH', json: { visible: false, source_notes: '' } });
    assert.equal(hide.status, 200);
    const hidden = (await hide.json()).video;
    assert.equal(hidden.visible, false);
    assert.equal(hidden.source.notes, null, 'an empty field clears it');
    const pub = (await (await call('/api/videos', { token: null })).json()).videos;
    assert.ok(!pub.some((v) => v.id === up.id), 'hidden clips leave the public list');
    assert.equal((await call(`/login/api/videos/${up.id}`, { method: 'PATCH', json: {} })).status, 400);
    assert.equal((await call(`/login/api/videos/${up.id}`, { method: 'PATCH', json: { title: '<b>' } })).status, 400);

    assert.equal((await call(`/login/api/videos/${up.id}`, { method: 'DELETE' })).status, 204);
    assert.deepEqual(await media(), [], 'deleting removes the file');
    assert.equal((await call(`/login/api/videos/${up.id}`, { method: 'DELETE' })).status, 404);
  });

  test('cleans up unfinished uploads', async () => {
    await writeFile(join(mediaDir, '.upload-0b0e7a52-3f1e-4c1a-9a43-6d6c0f9b1a2e'), 'partial');
    assert.equal(await cleanPartialUploads(mediaDir), 1);
    assert.deepEqual(await media(), []);
  });
});
