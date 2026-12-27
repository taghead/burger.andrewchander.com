// Tests for the repo's Node scripts. Run: npm run test:scripts (node --test)
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const script = (name) => new URL(name, import.meta.url).pathname;
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (role) => `${b64({ alg: 'HS256' })}.${b64({ role })}.signature-signature`;

// A tiny stand-in for an Angular build's index.html.
const FAKE_INDEX = `<!doctype html><html><head>
    <meta charset="utf-8" />
    <title>t</title>
    <!-- nginx replaces __CSP_NONCE__ with a fresh random value per response -->
    <script type="importmap" nonce="__CSP_NONCE__">{"integrity":{"chunk-A.js":"sha384-x"}}</script>
    <script src="main-ABCDEFGH.js" type="module" nonce="__CSP_NONCE__"></script>
  </head><body><app-root ngcspnonce="__CSP_NONCE__"></app-root></body></html>`;

function pagesBuild(env = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'pages-'));
  writeFileSync(join(dir, 'index.html'), FAKE_INDEX);
  const r = spawnSync(process.execPath, [script('build-pages.mjs'), dir], {
    env: { PATH: process.env.PATH, ...env },
    encoding: 'utf8',
  });
  return { ...r, dir, read: (f) => readFileSync(join(dir, f), 'utf8') };
}

test('build-pages: accounts off by default, meta CSP with script hash, no nonces left', () => {
  const r = pagesBuild();
  assert.equal(r.status, 0, r.stderr);
  const html = r.read('index.html');
  assert.match(html, /<meta charset="utf-8" \/>\n\s*<meta http-equiv="Content-Security-Policy"/);
  assert.match(html, /script-src 'self' 'sha256-[A-Za-z0-9+/]+=*'/);
  assert.doesNotMatch(html, /__CSP_NONCE__|nonce=/i);
  assert.match(html, /connect-src 'self';/);
  assert.deepEqual(JSON.parse(r.read('config.json')), { supabaseUrl: '', supabaseAnonKey: '' });
  assert.equal(r.read('404.html'), html);
  assert.ok(existsSync(join(r.dir, '.nojekyll')));
  assert.ok(!existsSync(join(r.dir, 'CNAME')));
});

test('build-pages: the script hash matches the inline import map exactly', async () => {
  const { createHash } = await import('node:crypto');
  const r = pagesBuild();
  const body = '{"integrity":{"chunk-A.js":"sha384-x"}}';
  const expected = createHash('sha256').update(body).digest('base64');
  assert.ok(r.read('index.html').includes(`'sha256-${expected}'`));
});

test('build-pages: valid Supabase settings and custom domain', () => {
  const key = jwt('anon');
  const r = pagesBuild({ SUPABASE_URL: 'https://abc.supabase.co/', SUPABASE_ANON_KEY: key, PAGES_CNAME: 'burger.example.com' });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.read('config.json')), { supabaseUrl: 'https://abc.supabase.co', supabaseAnonKey: key });
  assert.match(r.read('index.html'), /connect-src 'self' https:\/\/abc\.supabase\.co wss:\/\/abc\.supabase\.co/);
  assert.equal(r.read('CNAME'), 'burger.example.com\n');
});

const refusals = [
  ['a service_role key', { SUPABASE_URL: 'https://a.supabase.co', SUPABASE_ANON_KEY: jwt('service_role') }],
  ['a JWT with a non-string role', { SUPABASE_URL: 'https://a.supabase.co', SUPABASE_ANON_KEY: jwt(false) }],
  ['an sb_secret_ key', { SUPABASE_URL: 'https://a.supabase.co', SUPABASE_ANON_KEY: 'sb_secret_abcdefghijklmnopqrst' }],
  ['plain http to a real host', { SUPABASE_URL: 'http://a.supabase.co', SUPABASE_ANON_KEY: jwt('anon') }],
  ['a URL with a path or injection', { SUPABASE_URL: 'https://a.co/x";evil', SUPABASE_ANON_KEY: jwt('anon') }],
  ['only one of the two settings', { SUPABASE_URL: 'https://a.supabase.co' }],
  ['a key with odd characters', { SUPABASE_URL: 'https://a.supabase.co', SUPABASE_ANON_KEY: 'abc"<script>aaaaaaaaaaaaaaa' }],
  ['a bad custom domain', { PAGES_CNAME: 'not a domain/' }],
];
for (const [what, env] of refusals) {
  test(`build-pages: refuses ${what}`, () => {
    const r = pagesBuild(env);
    assert.equal(r.status, 64, `expected refusal, got ${r.status}: ${r.stdout}`);
    assert.ok(!readFileSync(join(r.dir, 'index.html'), 'utf8').includes('Content-Security-Policy'), 'nothing written');
  });
}

test('build-pages: refuses an index.html that is not a fresh build', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pages-'));
  writeFileSync(join(dir, 'index.html'), '<!doctype html><meta charset="utf-8"><app-root></app-root>');
  const r = spawnSync(process.execPath, [script('build-pages.mjs'), dir], { encoding: 'utf8' });
  assert.equal(r.status, 64);
});

test('check-videos: passes when all clips embed, fails and names a dead clip', () => {
  const run = (stub) =>
    spawnSync(
      process.execPath,
      ['--input-type=module', '-e', `globalThis.fetch = ${stub}; await import(${JSON.stringify(script('check-videos.mjs'))});`],
      { encoding: 'utf8' },
    );
  const allOk = run('async () => ({ ok: true, status: 200 })');
  assert.equal(allOk.status, 0, allOk.stdout);
  const oneDead = run("async (u) => u.includes('toZW65rksYY') ? { ok: false, status: 404 } : { ok: true, status: 200 }");
  assert.equal(oneDead.status, 1);
  assert.match(oneDead.stdout, /✗ toZW65rksYY {2}removed/);
});

test('validate: the repository passes', () => {
  const r = spawnSync(process.execPath, [script('validate.mjs')], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout);
});
