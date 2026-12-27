#!/usr/bin/env node
// Turns the Angular build (dist/burger) into a GitHub Pages site.
//
// GitHub Pages can't send custom headers or rewrite HTML per request, so:
//   - the Content-Security-Policy goes in a <meta> tag, with a sha256 hash for
//     Angular's inline import map instead of a per-response nonce;
//   - component styles need style-src 'unsafe-inline' (there is no nonce);
//   - frame-ancestors / X-Frame-Options can't be set (meta CSP ignores them).
// The Docker image keeps the stricter header-based policy; see README.
//
// Also writes config.json from SUPABASE_URL / SUPABASE_ANON_KEY (validated with
// the same rules as the container), 404.html for deep links, .nojekyll, and
// CNAME when PAGES_CNAME is set.
//
// Usage: node scripts/build-pages.mjs [distDir]

import { createHash } from 'node:crypto';
import { copyFile, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const dist = process.argv[2] ?? 'dist/burger';
const supabaseUrlRaw = (process.env.SUPABASE_URL ?? '').trim();
const supabaseKey = (process.env.SUPABASE_ANON_KEY ?? '').trim();
const cname = (process.env.PAGES_CNAME ?? '').trim();

function fail(message) {
  console.error(`build-pages: ${message}`);
  process.exit(64);
}

// ---- Supabase settings (same rules as docker/entrypoint.sh) ----
let supabaseUrl = '';
let connect = '';
if (supabaseUrlRaw || supabaseKey) {
  if (!supabaseUrlRaw || !supabaseKey) {
    fail('set both SUPABASE_URL and SUPABASE_ANON_KEY, or neither (accounts disabled)');
  }
  const url = supabaseUrlRaw.replace(/\/+$/, '');
  if (/^https:\/\/[A-Za-z0-9.-]{1,253}(:[0-9]{1,5})?$/.test(url)) {
    connect = `${url} wss://${url.slice('https://'.length)}`;
  } else if (/^http:\/\/(localhost|127\.0\.0\.1)(:[0-9]{1,5})?$/.test(url)) {
    connect = `${url} ws://${url.slice('http://'.length)}`; // local testing only
  } else {
    fail('SUPABASE_URL must be an https:// origin with no path (http:// only for localhost)');
  }
  if (!/^[A-Za-z0-9._-]{20,2048}$/.test(supabaseKey)) fail('SUPABASE_ANON_KEY has an unexpected format');
  if (supabaseKey.startsWith('sb_secret_')) fail('SUPABASE_ANON_KEY is a secret key; use the anon/publishable key');
  const parts = supabaseKey.split('.');
  if (parts.length === 3) {
    let role = null;
    try {
      role = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')).role ?? null;
    } catch {
      /* not a readable JWT */
    }
    if (role !== null && role !== 'anon') {
      fail('SUPABASE_ANON_KEY is not an anon key (refusing to publish it to a public site)');
    }
  }
  supabaseUrl = url;
}

if (cname && !/^(?=.{1,253}$)([a-z0-9](-?[a-z0-9])*\.)+[a-z]{2,63}$/i.test(cname)) {
  fail(`PAGES_CNAME '${cname}' is not a valid domain name`);
}

// ---- index.html: drop nonce plumbing, add a hash-based meta CSP ----
const indexPath = join(dist, 'index.html');
let html = await readFile(indexPath, 'utf8');
if (!html.includes('__CSP_NONCE__')) fail(`${indexPath} doesn't look like a fresh Angular build`);

html = html
  .replace(/\s*<!--[^>]*__CSP_NONCE__[^>]*-->/g, '') // the nginx note in index.html
  .replace(/\s+ngCspNonce="__CSP_NONCE__"/gi, '') // the build lowercases it
  .replace(/\s+nonce="__CSP_NONCE__"/g, '');
if (html.includes('__CSP_NONCE__')) fail('unexpected __CSP_NONCE__ left in index.html');

const hashes = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(
  ([, body]) => `'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`,
);

const csp = [
  "default-src 'none'",
  ['script-src', "'self'", ...hashes].join(' '),
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' data:",
  ['connect-src', "'self'", connect].filter(Boolean).join(' '),
  'frame-src https://www.youtube-nocookie.com',
  "manifest-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  "require-trusted-types-for 'script'",
  'trusted-types angular angular#bundler angular#unsafe-bypass',
].join('; ');

const meta = `<meta http-equiv="Content-Security-Policy" content="${csp}">`;
if (!/<meta charset="utf-8"\s*\/?>/i.test(html)) fail('no <meta charset> to anchor the CSP after');
html = html.replace(/(<meta charset="utf-8"\s*\/?>)/i, `$1\n    ${meta}`);

await writeFile(indexPath, html);
await copyFile(indexPath, join(dist, '404.html')); // deep links on GitHub Pages
await writeFile(
  join(dist, 'config.json'),
  JSON.stringify({ supabaseUrl, supabaseAnonKey: supabaseUrl ? supabaseKey : '' }) + '\n',
);
await writeFile(join(dist, '.nojekyll'), '');
if (cname) await writeFile(join(dist, 'CNAME'), cname + '\n');

console.log(
  `build-pages: ${dist} ready (${hashes.length} inline script hash(es), accounts ${
    supabaseUrl ? `enabled for ${supabaseUrl}` : 'disabled'
  }${cname ? `, domain ${cname}` : ''})`,
);
