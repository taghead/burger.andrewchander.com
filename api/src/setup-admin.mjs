#!/usr/bin/env node
// Creates or promotes an admin. Run inside the api container (setup.sh does this):
//
//   node src/setup-admin.mjs --email you@example.com      (password read from stdin)
//   node src/setup-admin.mjs --list
//   node src/setup-admin.mjs --remove you@example.com
//
// With the local auth server (AUTH_JWT_SECRET_FILE set), the account is created
// or its password updated through the auth server's admin API, already confirmed.
// With hosted Supabase, create the user in the Supabase dashboard first; this then
// only marks that email as an admin.

import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { loadConfig } from './config.mjs';
import { createPool, migrate } from './db.mjs';
import { normaliseEmail } from './validate.mjs';

const MIN_PASSWORD = 10;

function serviceToken(secret) {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ role: 'service_role', iss: 'burger-setup', iat: now, exp: now + 300 })}`;
  return `${unsigned}.${createHmac('sha256', secret).update(unsigned).digest('base64url')}`;
}

/** Asks for a line on the terminal without echoing it. */
function askHidden(question) {
  return new Promise((resolve, reject) => {
    const input = process.stdin;
    process.stdout.write(question);
    input.setRawMode(true);
    input.resume();
    input.setEncoding('utf8');
    let value = '';
    const done = (fn) => {
      input.setRawMode(false);
      input.pause();
      input.off('data', onData);
      process.stdout.write('\n');
      fn();
    };
    const onData = (chars) => {
      for (const ch of chars) {
        if (ch === '\r' || ch === '\n') return done(() => resolve(value));
        if (ch === '\u0003') return done(() => reject(new Error('cancelled')));
        if (ch === '\u007f' || ch === '\b') value = value.slice(0, -1);
        else if (ch >= ' ') value += ch;
      }
    };
    input.on('data', onData);
  });
}

async function readStdin() {
  if (process.stdin.isTTY) {
    // Interactive (docker compose run --rm burger-setup --email …): ask twice, hidden.
    for (;;) {
      const first = await askHidden(`Password (at least ${MIN_PASSWORD} characters): `);
      if (first.length < MIN_PASSWORD) {
        console.log('Too short, try again.');
        continue;
      }
      const again = await askHidden('Same password again: ');
      if (first === again) return first;
      console.log("Those didn't match, try again.");
    }
  }
  const chunks = [];
  for await (const c of process.stdin) chunks.push(c);
  return Buffer.concat(chunks).toString('utf8').replace(/\r?\n$/, '');
}

async function authAdmin(authUrl, token, method, path, body) {
  const res = await fetch(`${authUrl}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10_000),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function findUser(authUrl, token, email) {
  for (let page = 1; page <= 50; page++) {
    const { status, data } = await authAdmin(authUrl, token, 'GET', `/admin/users?page=${page}&per_page=100`);
    if (status !== 200) throw new Error(`auth server refused to list users (HTTP ${status})`);
    const users = data.users ?? [];
    const hit = users.find((u) => (u.email ?? '').toLowerCase() === email);
    if (hit) return hit;
    if (users.length < 100) return null;
  }
  return null;
}

async function main() {
  const args = process.argv.slice(2);
  const config = loadConfig();
  const pool = createPool(config.db);
  await migrate(pool);
  try {
    if (args[0] === '--list') {
      const { rows } = await pool.query('SELECT email, user_id, created_at FROM admins ORDER BY created_at');
      if (!rows.length) console.log('No admins yet.');
      for (const r of rows) console.log(`${r.email}${r.user_id ? '' : '  (not linked to an account yet)'}`);
      return;
    }
    if (args[0] === '--remove') {
      const email = normaliseEmail(args[1]);
      const { rowCount } = await pool.query('DELETE FROM admins WHERE email = $1', [email]);
      console.log(rowCount ? `Removed admin ${email}.` : `${email} was not an admin.`);
      return;
    }
    if (args[0] !== '--email') {
      console.error('Usage: setup-admin.mjs --email EMAIL  |  --list  |  --remove EMAIL');
      process.exitCode = 64;
      return;
    }
    const email = normaliseEmail(args[1]);
    const secretFile = process.env.AUTH_JWT_SECRET_FILE;
    let userId = null;

    if (secretFile && config.authUrl && !config.hostedAuth) {
      const password = await readStdin();
      const token = serviceToken(readFileSync(secretFile, 'utf8').trim());
      const existing = await findUser(config.authUrl, token, email);
      if (existing) {
        userId = existing.id;
        if (password) {
          if (password.length < MIN_PASSWORD) throw new Error(`password must be at least ${MIN_PASSWORD} characters`);
          const r = await authAdmin(config.authUrl, token, 'PUT', `/admin/users/${existing.id}`, { password, email_confirm: true });
          if (r.status !== 200) throw new Error(`could not update the password (HTTP ${r.status}: ${r.data.msg ?? r.data.message ?? ''})`);
          console.log(`Updated the password for ${email}.`);
        } else {
          console.log(`${email} already has an account; keeping its password.`);
        }
      } else {
        if (password.length < MIN_PASSWORD) throw new Error(`password must be at least ${MIN_PASSWORD} characters`);
        const r = await authAdmin(config.authUrl, token, 'POST', '/admin/users', { email, password, email_confirm: true });
        if (r.status !== 200 && r.status !== 201) throw new Error(`could not create the account (HTTP ${r.status}: ${r.data.msg ?? r.data.message ?? ''})`);
        userId = r.data.id;
        console.log(`Created the account ${email}.`);
      }
    } else {
      console.log('Hosted sign-in: make sure this user exists in your Supabase project (Authentication > Users).');
    }

    await pool.query(
      `INSERT INTO admins (email, user_id) VALUES ($1, $2)
       ON CONFLICT (email) DO UPDATE SET user_id = COALESCE(EXCLUDED.user_id, admins.user_id)`,
      [email, userId],
    );
    console.log(`${email} is an admin. Sign in at /login.`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(`setup-admin: ${err.message}`);
  process.exit(1);
});
