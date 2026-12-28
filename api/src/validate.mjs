// Pure validation helpers (no I/O), shared by the routes and unit-tested.

export const PLATFORMS = ['youtube', 'tiktok', 'instagram', 'twitter', 'facebook', 'reddit', 'vimeo', 'other'];

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const ID = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_HOSTS = new Set([
  'youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com',
  'youtu.be', 'www.youtube-nocookie.com', 'youtube-nocookie.com',
]);

/** Extracts an 11-character YouTube id from a bare id or any common YouTube URL form. */
export function parseYouTubeId(input) {
  if (typeof input !== 'string') return null;
  const value = input.trim();
  if (ID.test(value)) return value;
  let url;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (!['https:', 'http:'].includes(url.protocol) || !YOUTUBE_HOSTS.has(url.hostname.toLowerCase())) return null;
  let candidate = null;
  if (url.hostname.toLowerCase() === 'youtu.be') {
    candidate = url.pathname.split('/')[1];
  } else if (url.pathname === '/watch') {
    candidate = url.searchParams.get('v');
  } else {
    const m = url.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/?#]+)/);
    candidate = m?.[1] ?? null;
  }
  return candidate && ID.test(candidate) ? candidate : null;
}

// Control characters (except none) and angle brackets are never allowed in text fields.
// eslint-disable-next-line no-control-regex
const BAD_TEXT = /[\u0000-\u001f\u007f<>]/;

function text(value, field, { max, required = false, multiline = false } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) throw new HttpError(400, `${field} is required`);
    return null;
  }
  if (typeof value !== 'string') throw new HttpError(400, `${field} must be text`);
  const v = value.trim();
  if (!v) {
    if (required) throw new HttpError(400, `${field} is required`);
    return null;
  }
  if (v.length > max) throw new HttpError(400, `${field} must be at most ${max} characters`);
  const check = multiline ? v.replace(/\r?\n/g, ' ') : v;
  if (BAD_TEXT.test(check)) throw new HttpError(400, `${field} contains characters that aren't allowed`);
  return v;
}

export const title = (v, required = true) => text(v, 'title', { max: 200, required });

export function sourceFields(input = {}) {
  const platform = input.source_platform ?? input.platform ?? null;
  if (platform !== null && platform !== '' && !PLATFORMS.includes(platform)) {
    throw new HttpError(400, `source platform must be one of: ${PLATFORMS.join(', ')}`);
  }
  let url = text(input.source_url, 'source URL', { max: 2048 });
  if (url) {
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      throw new HttpError(400, 'source URL must be a full http(s) link');
    }
    if (!['https:', 'http:'].includes(parsed.protocol) || parsed.username || parsed.password) {
      throw new HttpError(400, 'source URL must be a full http(s) link');
    }
    url = parsed.href;
  }
  const published = text(input.source_published, 'source date', { max: 10 });
  if (published) {
    const m = published.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const d = m && new Date(`${published}T00:00:00Z`);
    if (!m || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== published || d.getUTCFullYear() < 2005) {
      throw new HttpError(400, 'source date must be a real date (YYYY-MM-DD)');
    }
  }
  return {
    source_platform: platform || null,
    source_url: url,
    source_title: text(input.source_title, 'source title', { max: 200 }),
    source_channel: text(input.source_channel, 'source channel', { max: 200 }),
    source_published: published,
    source_notes: text(input.source_notes, 'source notes', { max: 2000, multiline: true }),
  };
}

export function bool(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  if (value === true || value === 'true' || value === 'on' || value === '1') return true;
  if (value === false || value === 'false' || value === 'off' || value === '0') return false;
  throw new HttpError(400, 'visible must be true or false');
}

/**
 * Identifies a video container from its first bytes. Returns { mime, ext } or null.
 * The declared type and file name are ignored.
 */
export function sniffVideo(head) {
  if (!head || head.length < 12) return null;
  // ISO base media (MP4 / QuickTime / 3GP): size(4) 'ftyp' brand(4)
  if (head.toString('latin1', 4, 8) === 'ftyp') {
    const brand = head.toString('latin1', 8, 12);
    if (brand === 'qt  ') return { mime: 'video/quicktime', ext: 'mov' };
    if (brand.startsWith('3g')) return { mime: 'video/3gpp', ext: '3gp' };
    return { mime: 'video/mp4', ext: 'mp4' };
  }
  // Matroska / WebM: EBML magic, DocType "webm" or "matroska" in the header
  if (head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) {
    const h = head.subarray(0, 64);
    if (h.includes(Buffer.from('webm'))) return { mime: 'video/webm', ext: 'webm' };
    if (h.includes(Buffer.from('matroska'))) return { mime: 'video/x-matroska', ext: 'mkv' };
    return null;
  }
  if (head.toString('latin1', 0, 4) === 'OggS') return { mime: 'video/ogg', ext: 'ogv' };
  if (head.toString('latin1', 0, 4) === 'RIFF' && head.toString('latin1', 8, 12) === 'AVI ') return { mime: 'video/x-msvideo', ext: 'avi' };
  if (head.toString('latin1', 0, 3) === 'FLV') return { mime: 'video/x-flv', ext: 'flv' };
  // MPEG program stream (pack header) and transport stream (sync byte every 188 bytes)
  if (head[0] === 0x00 && head[1] === 0x00 && head[2] === 0x01 && head[3] === 0xba) return { mime: 'video/mpeg', ext: 'mpg' };
  if (head.length > 188 && head[0] === 0x47 && head[188] === 0x47) return { mime: 'video/mp2t', ext: 'ts' };
  // ASF (WMV): fixed 16-byte GUID
  if (head.subarray(0, 8).equals(Buffer.from([0x30, 0x26, 0xb2, 0x75, 0x8e, 0x66, 0xcf, 0x11]))) return { mime: 'video/x-ms-wmv', ext: 'wmv' };
  return null;
}

/** Video formats browsers play as-is from this server (everything else is converted to WebM). */
export const PLAYABLE = { mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', ogv: 'video/ogg' };

/**
 * Classifies an upload by its first bytes: a video (any container above), a ZIP of
 * videos and sidecars, or a sidecar JSON file. Returns { type, ext, mime } or null.
 */
export function sniffUpload(head) {
  const video = sniffVideo(head);
  if (video) return { type: 'video', ...video };
  if (head && head.length >= 4 && head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04) {
    return { type: 'zip', ext: 'zip', mime: 'application/zip' };
  }
  const text = head ? head.toString('utf8').replace(/^\uFEFF/, '').trimStart() : '';
  if (text.startsWith('{') || text.startsWith('[')) return { type: 'json', ext: 'json', mime: 'application/json' };
  return null;
}

export const isUuid = (v) => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);

export function normaliseEmail(value) {
  const v = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (!v || v.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw new HttpError(400, 'a valid email is required');
  return v;
}
