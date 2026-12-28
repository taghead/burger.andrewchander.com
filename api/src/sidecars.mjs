import { HttpError, bool, parseYouTubeId, sourceFields, title } from './validate.mjs';

/*
 * Sidecar files pre-fill clip details for bulk imports. Accepted shapes:
 *
 *   sidecars.json (in a ZIP, or uploaded on its own):
 *     { "videos": [ { "file": "clip.mp4", "title": "…", "visible": true,
 *                     "source": { "platform": "youtube", "url": "…", "title": "…",
 *                                 "channel": "…", "published": "2019-05-04", "notes": "…" } },
 *                   { "youtube": "https://youtu.be/…", "title": "…" } ] }
 *     or just the array.
 *   clip.mp4.json or clip.json next to clip.mp4 in the ZIP: one entry, "file" optional.
 *
 * "source_url", "source_channel"… at the top level of an entry work too.
 * An entry with "youtube" and no "file" adds a YouTube clip (downloaded by the worker).
 */

const MAX_ENTRIES = 1000;

/** Maps an entry's nested "source" object (or flat source_* keys) to column names. */
function sourceOf(entry) {
  const nested = entry.source && typeof entry.source === 'object' && !Array.isArray(entry.source) ? entry.source : {};
  const flat = {};
  for (const key of ['platform', 'url', 'title', 'channel', 'published', 'notes']) {
    const value = nested[key] ?? entry[`source_${key}`];
    if (value !== undefined && value !== null) flat[`source_${key}`] = typeof value === 'string' ? value : String(value);
  }
  if (typeof flat.source_platform === 'string') flat.source_platform = flat.source_platform.toLowerCase().replace(/^x$/, 'twitter');
  return sourceFields(flat);
}

/**
 * Validates one entry. Returns { file?, youtubeId?, title?, visible, source } or
 * throws HttpError with a message for the import report.
 */
export function normaliseEntry(entry) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) throw new HttpError(400, 'each entry must be an object');
  // visible stays undefined when not given, so the import's own setting applies.
  const out = { visible: entry.visible === undefined ? undefined : bool(entry.visible, true), source: sourceOf(entry) };
  if (entry.file !== undefined) {
    if (typeof entry.file !== 'string' || !entry.file.trim() || entry.file.length > 255) throw new HttpError(400, '"file" must be a file name');
    out.file = entry.file.trim().replace(/\\/g, '/');
  }
  if (entry.youtube !== undefined) {
    const id = parseYouTubeId(entry.youtube);
    if (!id) throw new HttpError(400, `"${String(entry.youtube).slice(0, 80)}" isn't a YouTube link or id`);
    out.youtubeId = id;
  }
  if (out.file && out.youtubeId) throw new HttpError(400, 'an entry has either "file" or "youtube", not both');
  out.title = title(entry.title, false);
  return out;
}

/**
 * Parses a sidecar document. Returns { entries, errors } where errors are
 * { item, error } for the import report. Never throws for bad entries; throws
 * HttpError only when the document itself is unusable.
 */
export function parseSidecars(text, { fallbackFile } = {}) {
  let doc;
  try {
    doc = JSON.parse(String(text).replace(/^\uFEFF/, ''));
  } catch {
    throw new HttpError(400, 'the sidecar is not valid JSON');
  }
  let list;
  if (Array.isArray(doc)) list = doc;
  else if (doc && typeof doc === 'object' && Array.isArray(doc.videos)) list = doc.videos;
  else if (doc && typeof doc === 'object') list = [{ ...doc, file: doc.file ?? fallbackFile }];
  else throw new HttpError(400, 'the sidecar must be an object or a list');
  if (list.length > MAX_ENTRIES) throw new HttpError(400, `a sidecar may list at most ${MAX_ENTRIES} videos`);

  const entries = [];
  const errors = [];
  list.forEach((entry, i) => {
    try {
      entries.push(normaliseEntry(entry));
    } catch (err) {
      const label = entry && typeof entry === 'object' ? (entry.file ?? entry.youtube ?? `entry ${i + 1}`) : `entry ${i + 1}`;
      errors.push({ item: String(label).slice(0, 255), error: err instanceof HttpError ? err.message : 'invalid entry' });
    }
  });
  return { entries, errors };
}

/** A readable default title from a file name: "my_burger-clip.mp4" -> "my burger clip". */
export function titleFromFile(name) {
  const base = String(name).split('/').pop().replace(/\.[^.]+$/, '');
  const clean = base.replace(/[_]+/g, ' ').replace(/[<>\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim();
  return (clean || 'Untitled clip').slice(0, 200);
}
