import { randomBytes } from 'node:crypto';
import { chmod, chown, mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

/*
 * One-shot set-up, run as root by the "init" service before anything else starts.
 * Everything the stack keeps lives in one host folder (DATA_DIR, ./data/burger):
 *
 *   db/           PostgreSQL's data (owned and set up by the postgres image itself)
 *   media/        converted videos, served by the site; incoming/ = waiting for the worker
 *   secrets/      random passwords + the JWT signing key (db, auth and setup read these)
 *     initdb/     the database's first-start script (least-privilege roles and schemas)
 *   api-secrets/  only the API's own database password (the API and worker mount this)
 *   mail/         Mailpit's mailbox
 *
 * Nothing here is ever a default value: secrets are generated on the first start and
 * kept. The top folder is closed to other users on the host (0700); the containers
 * reach their own sub-folders through their mounts.
 */

const APP_UID = 1000; // the API / worker user (node)
const root = process.env.DATA_DIR || '/data';
const dbHost = process.env.DB_HOST || 'burger-db';

const gen = () => randomBytes(30).toString('base64url').slice(0, 40);
const exists = async (p) => (await stat(p).catch(() => null))?.size > 0;
const log = (msg) => console.log(`init: ${msg}`);

async function dir(path, mode, uid = 0, gid = uid) {
  await mkdir(path, { recursive: true });
  await chmod(path, mode);
  await chown(path, uid, gid).catch((err) => {
    // Rootless Docker or some network file systems refuse chown; carry on and say so.
    log(`could not change the owner of ${path} (${err.code}); make sure uid ${uid} can write to it`);
  });
}

async function secret(path) {
  if (!(await exists(path))) {
    await writeFile(path, `${gen()}\n`, { mode: 0o644 });
    log(`created ${path.split('/').pop()}`);
  }
  await chmod(path, 0o644);
  return (await readFile(path, 'utf8')).trim();
}

export async function init() {
  await dir(root, 0o700);
  const secrets = join(root, 'secrets');
  const apiSecrets = join(root, 'api-secrets');
  await dir(secrets, 0o755);
  await dir(join(secrets, 'initdb'), 0o755);
  await dir(apiSecrets, 0o755);
  await dir(join(root, 'media'), 0o755, APP_UID);
  await dir(join(root, 'media', 'incoming'), 0o700, APP_UID);
  // Mailpit's user differs between image versions; the parent folder is root-only anyway.
  await dir(join(root, 'mail'), 0o777);
  await mkdir(join(root, 'db'), { recursive: true }); // the postgres image sets its owner and mode

  await secret(join(secrets, 'postgres_password'));
  const authPw = await secret(join(secrets, 'auth_db_password'));
  const apiPw = await secret(join(secrets, 'api_db_password'));
  const jwt = await secret(join(secrets, 'jwt_secret'));

  // The auth server (GoTrue) reads these from an env file (auth -c ...).
  await writeFile(
    join(secrets, 'auth.env'),
    `GOTRUE_JWT_SECRET=${jwt}\nGOTRUE_DB_DATABASE_URL=postgres://auth_admin:${encodeURIComponent(authPw)}@${dbHost}:5432/burger?search_path=auth&sslmode=disable\n`,
    { mode: 0o644 },
  );
  // The API and worker get only their own database password.
  await writeFile(join(apiSecrets, 'db_password'), `${apiPw}\n`, { mode: 0o644 });

  // Runs once, when PostgreSQL creates its data folder (docker-entrypoint-initdb.d).
  await writeFile(
    join(secrets, 'initdb', '10-roles.sh'),
    `#!/bin/sh
# Written by burger-init. Separate least-privilege roles and schemas for the auth
# server and the API. Runs once, when the database is first created.
set -eu
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \\
  -v auth_pw="$(cat /secrets/auth_db_password)" -v api_pw="$(cat /secrets/api_db_password)" <<'SQL'
REVOKE CREATE ON SCHEMA public FROM PUBLIC;

CREATE ROLE auth_admin LOGIN PASSWORD :'auth_pw' NOSUPERUSER NOCREATEDB NOCREATEROLE;
CREATE SCHEMA auth AUTHORIZATION auth_admin;
ALTER ROLE auth_admin SET search_path = auth;

CREATE ROLE burger_api LOGIN PASSWORD :'api_pw' NOSUPERUSER NOCREATEDB NOCREATEROLE;
CREATE SCHEMA burger AUTHORIZATION burger_api;
ALTER ROLE burger_api SET search_path = burger;
SQL
echo "initdb: roles and schemas ready"
`,
    { mode: 0o755 },
  );
  log(`ready (${root})`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  init().catch((err) => {
    console.error(`init: ${err.message}`);
    process.exit(1);
  });
}
