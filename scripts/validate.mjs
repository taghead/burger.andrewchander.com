#!/usr/bin/env node
// Validates the project's data and configuration files. Runs in CI (npm run validate).
// Each check prints ✓ or ✗; exit code 1 if anything is wrong.

import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';

const root = new URL('..', import.meta.url);
const read = (p) => readFile(new URL(p, root), 'utf8');
const problems = [];
const ok = [];

function check(name, errors) {
  const list = (Array.isArray(errors) ? errors : [errors]).filter(Boolean);
  if (list.length) problems.push(...list.map((e) => `${name}: ${e}`));
  else ok.push(name);
}

// ---- src/app/videos.json: the playlist ----
{
  const errors = [];
  let videos;
  try {
    videos = JSON.parse(await read('src/app/videos.json'));
  } catch (e) {
    errors.push(`not valid JSON (${e.message})`);
  }
  if (videos !== undefined) {
    if (!Array.isArray(videos)) errors.push('must be a JSON array');
    else {
      if (videos.length < 2) errors.push('needs at least 2 clips for "Consume another"');
      const seen = new Map();
      videos.forEach((v, i) => {
        const at = `entry ${i + 1}`;
        if (!v || typeof v !== 'object' || Array.isArray(v)) return errors.push(`${at} is not an object`);
        const extra = Object.keys(v).filter((k) => k !== 'id' && k !== 'title');
        if (extra.length) errors.push(`${at} has unknown field(s): ${extra.join(', ')}`);
        if (typeof v.id !== 'string' || !/^[A-Za-z0-9_-]{11}$/.test(v.id)) {
          errors.push(`${at} id ${JSON.stringify(v.id)} is not an 11-character YouTube id`);
        } else if (seen.has(v.id)) {
          errors.push(`${at} duplicates entry ${seen.get(v.id)} (${v.id})`);
        } else seen.set(v.id, i + 1);
        if (typeof v.title !== 'string' || !v.title.trim()) errors.push(`${at} needs a title`);
        else if (v.title.length > 200) errors.push(`${at} title is over 200 characters`);
        else if (/[\u0000-\u001f\u007f<>]/.test(v.title)) errors.push(`${at} title has control characters or < >`);
      });
    }
  }
  check('videos.json playlist', errors);
}

// ---- public/config.json must not carry real settings ----
{
  const errors = [];
  try {
    const cfg = JSON.parse(await read('public/config.json'));
    if (cfg.supabaseUrl || cfg.supabaseAnonKey) {
      errors.push('must stay empty in the repo; settings come from env vars / repo variables');
    }
  } catch (e) {
    errors.push(`not valid JSON (${e.message})`);
  }
  check('public/config.json has no committed settings', errors);
}

// ---- No secrets or env files tracked by git ----
{
  let tracked = [];
  try {
    tracked = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' }).split('\n');
  } catch {
    /* not a git checkout */
  }
  const bad = tracked.filter((f) => /(^|\/)\.env($|\.(?!example$))|\.(pem|key|p12)$|(^|\/)id_(rsa|ed25519)/.test(f));
  check('no env files or private keys tracked by git', bad.map((f) => `${f} is committed`));
  const leaks = [];
  // Files that deliberately contain fake secret-looking strings to test rejection.
  const fixtures = /(\.spec\.ts$|\.test\.mjs$|^e2e\/|^scripts\/(validate|build-pages)\.mjs$)/;
  const jwtLike = /eyJ[A-Za-z0-9_-]{5,}\.(eyJ[A-Za-z0-9_-]{5,})\.[A-Za-z0-9_-]{5,}/g;
  for (const f of tracked.filter((f) => /\.(ts|js|mjs|json|ya?ml|html|md|sh|conf|env|txt)$/.test(f) && !f.endsWith('package-lock.json'))) {
    const text = await read(f).catch(() => '');
    for (const [, payload] of text.matchAll(jwtLike)) {
      try {
        const role = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')).role;
        if (role === 'service_role') leaks.push(`${f} contains a service_role JWT`);
      } catch {
        /* not a JWT */
      }
    }
    if (!fixtures.test(f) && /sb_secret_[A-Za-z0-9_-]{10,}/.test(text)) leaks.push(`${f} contains an sb_secret_ key`);
  }
  check('no Supabase secrets in tracked files', leaks);
}

// ---- index.html contract with nginx and the Pages build ----
{
  const html = await read('src/index.html');
  check('index.html keeps the CSP nonce placeholder', html.includes('ngCspNonce="__CSP_NONCE__"') ? null : 'missing ngCspNonce="__CSP_NONCE__"');
  check('index.html preloads config.json relatively', /<link rel="preload" href="config\.json" as="fetch" crossorigin/.test(html) ? null : 'missing relative config.json preload');
  check('index.html has <meta charset> first (Pages CSP anchor)', /<head>\s*<meta charset="utf-8"/i.test(html) ? null : '<meta charset="utf-8"> must be the first thing in <head>');
}

// ---- Version consistency ----
{
  const pkg = JSON.parse(await read('package.json'));
  const changelog = await read('CHANGELOG.md');
  const top = changelog.match(/^## (\d+\.\d+\.\d+)/m)?.[1];
  check('package.json version matches the newest CHANGELOG entry', top === pkg.version ? null : `package.json ${pkg.version} vs CHANGELOG ${top}`);
  const lock = JSON.parse(await read('package-lock.json'));
  check('package-lock.json is in sync with package.json', lock.version === pkg.version ? null : `lock ${lock.version} vs package ${pkg.version}`);
}

// ---- nginx config wiring ----
{
  const conf = await read('docker/nginx.conf');
  const headers = await read('docker/security-headers.conf');
  const errors = [];
  for (const inc of ['/tmp/runtime/nginx-vars.conf', '/tmp/runtime/realip.conf', '/etc/nginx/snippets/security-headers.conf']) {
    if (!conf.includes(`include ${inc};`)) errors.push(`missing include ${inc}`);
  }
  if (!/worker_processes \d+;/.test(conf)) errors.push('worker_processes must be a fixed number, not auto');
  const addHeaderLocations = [...conf.matchAll(/location[^{]*\{([^}]*)\}/g)].filter(([, body]) => body.includes('add_header'));
  for (const [whole, body] of addHeaderLocations) {
    if (!body.includes('security-headers.conf')) errors.push(`a location with add_header lacks the security headers: ${whole.split('{')[0].trim()}`);
  }
  if (!headers.includes("'nonce-$request_id'")) errors.push('CSP lost its nonce');
  if (!conf.includes('include /tmp/runtime/app-locations.conf;')) errors.push('missing include /tmp/runtime/app-locations.conf');
  if (!/map "\$request_method:\$uri" \$method_blocked/.test(conf)) errors.push('the write-method allow-list is gone');
  check('nginx config and security headers', errors);
}

// ---- Optional services: API + local auth wiring ----
{
  const api = await read('docker/api.conf');
  const auth = await read('docker/local-auth.conf');
  const headers = await read('docker/security-headers.conf');
  const errors = [];
  // Angular's build puts fonts in /media/, so uploads must never be served from there.
  if (/location[^{]*\/media\//.test(api)) errors.push('uploads must not be served under /media/ (Angular uses it)');
  const uploads = api.match(/location ~ "\^\/uploads\/\(([^"]+)\)\$"/);
  if (!uploads || !uploads[1].includes('[0-9a-f]{8}-')) errors.push('uploads must only match <uuid>.<ext> names');
  if (!/location \^~ \/login\/auth\/v1\/admin \{\s*return 404;/.test(auth)) errors.push("the auth server's admin API must stay blocked");
  if (!headers.includes("media-src 'self'")) errors.push("CSP needs media-src 'self' for uploads");
  check('API, uploads and local auth locations', errors);
}

// ---- Compose: self-contained, private by default, secrets where they belong ----
{
  const compose = await read('docker-compose.yml');
  const service = (name) => compose.match(new RegExp(`\\n  ${name}:\\n([\\s\\S]*?)(?=\\n  [a-z-]+:\\n|\\n[a-z]|$)`))?.[1] ?? '';
  const errors = [];
  const names = ['web', 'api', 'worker', 'auth', 'db', 'init', 'setup', 'mail'].map((n) => `burger-${n}`);
  for (const name of names) {
    const body = service(name);
    // The service and its container share one name, so `docker compose logs burger-api`
    // and `docker logs burger-api` mean the same thing.
    if (!body) errors.push(`no ${name} service`);
    else if (!new RegExp(`container_name: ${name}\\n`).test(body)) errors.push(`${name} should have container_name: ${name}`);
    // Only image references and data folders: the file must work on its own.
    for (const m of body.matchAll(/^\s+- (\.\/[^:\s]+|\.\.\/[^:\s]+):/gm)) errors.push(`${name} mounts ${m[1]} from the repo`);
    for (const m of body.matchAll(/^\s+- ([^$\s"'][^:\s]*):\/(?!tmp)/gm)) errors.push(`${name} uses a volume (${m[1]}); keep data under \${DATA_DIR}`);
    if (/^\s+build:/m.test(body)) errors.push(`${name} has build: (it belongs in docker-compose.build.yml)`);
    // Ports stay closed until the user opens them.
    if (/^\s+ports:/m.test(body)) errors.push(`${name} publishes ports by default`);
  }
  for (const name of ['burger-api', 'burger-worker']) {
    const body = service(name);
    if (/\/secrets:/.test(body) && !/api-secrets:\/secrets:ro/.test(body)) errors.push(`${name} must mount only api-secrets`);
    if (/JWT_SECRET/.test(body)) errors.push(`${name} must not get the JWT secret`);
  }
  if (!/profiles: \["setup"\]/.test(service('burger-setup'))) errors.push('the setup service must stay behind the "setup" profile');
  if (!/GOTRUE_DISABLE_SIGNUP: "true"/.test(service('burger-auth'))) errors.push('sign-ups must stay disabled');
  if (!/user: "0:0"/.test(service('burger-init')) || !/network_mode: none/.test(service('burger-init'))) errors.push('init runs as root with no network');
  check('docker-compose.yml is self-contained, private by default, secrets locked down', errors);
}

// ---- Shell scripts: Alpine's BusyBox (musl regex) caps repeat counts at 255 ----
{
  const errors = [];
  for (const file of ['docker/entrypoint.sh', 'setup.sh', 'e2e/fake-ytdlp.sh']) {
    const text = await read(file);
    for (const m of text.matchAll(/\{(\d+)(?:,(\d*))?\}/g)) {
      if (Number(m[1]) > 255 || Number(m[2] || 0) > 255) errors.push(`${file}: ${m[0]} (BusyBox grep on Alpine rejects repeats over 255)`);
    }
  }
  check('container shell scripts avoid regex repeats over 255', errors);
}

// ---- API image: no VOLUME (init mounts the data folder's parent; a VOLUME would hide media/) ----
{
  const errors = [];
  if (/^\s*VOLUME\b/m.test(await read('api/Dockerfile'))) errors.push('api/Dockerfile must not declare a VOLUME');
  check('the API image declares no VOLUME (init must see the real media folder)', errors);
}

// ---- API package ----
{
  const pkg = JSON.parse(await read('api/package.json'));
  const lock = JSON.parse(await read('api/package-lock.json'));
  const errors = [];
  for (const [dep, range] of Object.entries(pkg.dependencies ?? {})) {
    if (lock.packages?.['']?.dependencies?.[dep] !== range) errors.push(`${dep} ${range} is not in api/package-lock.json`);
  }
  check('api/package-lock.json is in sync with api/package.json', errors);
}

for (const name of ok) console.log(`✓ ${name}`);
for (const p of problems) console.log(`✗ ${p}`);
console.log(`\n${ok.length} checks passed${problems.length ? `, ${problems.length} problem(s)` : ''}`);
process.exit(problems.length ? 1 : 0);
