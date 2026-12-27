import { readFileSync } from 'node:fs';

function secret(fileVar, plainVar) {
  const file = process.env[fileVar];
  if (file) return readFileSync(file, 'utf8').trim();
  return process.env[plainVar] ?? '';
}

function int(name, fallback, { min = 1, max = Number.MAX_SAFE_INTEGER } = {}) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) throw new Error(`${name} must be an integer between ${min} and ${max}`);
  return n;
}

export function loadConfig() {
  // Hosted Supabase wins when configured; otherwise the local auth server.
  const supabaseUrl = (process.env.SUPABASE_URL ?? '').replace(/\/+$/, '');
  const authUrl = (process.env.AUTH_URL || (supabaseUrl ? `${supabaseUrl}/auth/v1` : process.env.LOCAL_AUTH_URL) || '')
    .replace(/\/+$/, '');
  if (authUrl && !/^https?:\/\/[^\s/]+(\/[^\s]*)?$/.test(authUrl)) throw new Error('AUTH_URL must be an http(s) URL');
  return {
    port: int('PORT', 3000, { max: 65535 }),
    db: {
      host: process.env.DB_HOST ?? 'db',
      port: int('DB_PORT', 5432, { max: 65535 }),
      database: process.env.DB_NAME ?? 'burger',
      user: process.env.DB_USER ?? 'burger_api',
      password: secret('DB_PASSWORD_FILE', 'DB_PASSWORD'),
    },
    // Where the API checks access tokens: the local auth server (http://auth:9999)
    // or a hosted Supabase project (https://<ref>.supabase.co/auth/v1).
    authUrl,
    authApiKey: process.env.AUTH_APIKEY || (supabaseUrl ? (process.env.SUPABASE_ANON_KEY ?? '') : ''),
    hostedAuth: Boolean(supabaseUrl),
    mediaDir: process.env.MEDIA_DIR ?? '/data/media',
    maxUploadBytes: int('MAX_UPLOAD_MB', 500, { max: 10_000 }) * 1024 * 1024,
    seedFile: process.env.SEED_FILE ?? new URL('../seed/videos.json', import.meta.url).pathname,
  };
}
