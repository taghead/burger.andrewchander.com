import { readFileSync } from 'node:fs';

function secret(fileVar, plainVar) {
  const file = process.env[fileVar];
  if (file) return readFileSync(file, 'utf8').trim();
  return process.env[plainVar] ?? '';
}

function flag(name, fallback) {
  const raw = (process.env[name] ?? '').trim().toLowerCase();
  if (!raw) return fallback;
  if (['1', 'true', 'yes', 'on'].includes(raw)) return true;
  if (['0', 'false', 'no', 'off'].includes(raw)) return false;
  throw new Error(`${name} must be true or false`);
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
      host: process.env.DB_HOST ?? 'burger-db',
      port: int('DB_PORT', 5432, { max: 65535 }),
      database: process.env.DB_NAME ?? 'burger',
      user: process.env.DB_USER ?? 'burger_api',
      password: secret('DB_PASSWORD_FILE', 'DB_PASSWORD'),
    },
    // Where the API checks access tokens: the local auth server (http://burger-auth:9999)
    // or a hosted Supabase project (https://<ref>.supabase.co/auth/v1).
    authUrl,
    authApiKey: process.env.AUTH_APIKEY || (supabaseUrl ? (process.env.SUPABASE_ANON_KEY ?? '') : ''),
    hostedAuth: Boolean(supabaseUrl),
    mediaDir: process.env.MEDIA_DIR ?? '/data/media',
    maxUploadBytes: int('MAX_UPLOAD_MB', 500, { max: 10_000 }) * 1024 * 1024,
    // A ZIP may unpack to at most this much (its videos are each capped at MAX_UPLOAD_MB).
    maxImportBytes: int('MAX_IMPORT_MB', 4096, { max: 100_000 }) * 1024 * 1024,
    // Download YouTube clips (with yt-dlp) and serve them from this server.
    youtubeDownload: flag('YOUTUBE_DOWNLOAD', true),
    // Netscape-format cookies for yt-dlp, if YouTube blocks this server (see README).
    ytdlpCookiesFile: process.env.YTDLP_COOKIES_FILE || null,
    // The optional PO-token helper (burger-pot), e.g. http://burger-pot:4416.
    ytdlpPotUrl: process.env.YTDLP_POT_URL || null,
    workerThreads: int('WORKER_THREADS', 2, { max: 64 }),
    workerPollMs: int('WORKER_POLL_MS', 5000, { min: 100, max: 600_000 }),
    seedFile: process.env.SEED_FILE ?? new URL('../seed/videos.json', import.meta.url).pathname,
  };
}
