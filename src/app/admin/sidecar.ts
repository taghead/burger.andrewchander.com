import { PLATFORM_LABELS } from '../clips';

/** Form values a sidecar can pre-fill (empty string = not given). */
export interface SidecarValues {
  title: string;
  visible: boolean | null;
  source_platform: string;
  source_url: string;
  source_title: string;
  source_channel: string;
  source_published: string;
  source_notes: string;
}

const text = (v: unknown, max: number) =>
  typeof v === 'string' || typeof v === 'number' ? String(v).trim().slice(0, max) : '';

/**
 * Reads a sidecar file (the same format the bulk import uses) and picks the entry
 * for `fileName` if it lists several, else the first one. Throws a readable Error
 * when the file isn't usable. The server validates everything again on upload.
 */
export function readSidecar(json: string, fileName?: string | null): SidecarValues {
  let doc: unknown;
  try {
    doc = JSON.parse(json.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error("That sidecar isn't valid JSON.");
  }
  const list: unknown[] = Array.isArray(doc)
    ? doc
    : doc && typeof doc === 'object' && Array.isArray((doc as { videos?: unknown }).videos)
      ? (doc as { videos: unknown[] }).videos
      : [doc];
  const objects = list.filter(
    (e): e is Record<string, unknown> => !!e && typeof e === 'object' && !Array.isArray(e),
  );
  if (!objects.length) throw new Error('That sidecar has no entries.');
  const base = (n: unknown) =>
    String(n ?? '')
      .split(/[\\/]/)
      .pop()
      ?.toLowerCase() ?? '';
  const wanted = fileName ? base(fileName) : '';
  const entry = (wanted && objects.find((o) => base(o['file']) === wanted)) || objects[0]!;
  const source =
    entry['source'] && typeof entry['source'] === 'object'
      ? (entry['source'] as Record<string, unknown>)
      : {};
  const pick = (key: string, max: number) => text(source[key] ?? entry[`source_${key}`], max);
  let platform = pick('platform', 20).toLowerCase();
  if (platform === 'x') platform = 'twitter';
  const visible = entry['visible'];
  return {
    title: text(entry['title'], 200),
    visible: typeof visible === 'boolean' ? visible : null,
    source_platform: platform in PLATFORM_LABELS ? platform : '',
    source_url: pick('url', 2048),
    source_title: pick('title', 200),
    source_channel: pick('channel', 200),
    source_published: /^\d{4}-\d{2}-\d{2}$/.test(pick('published', 10))
      ? pick('published', 10)
      : '',
    source_notes: pick('notes', 2000),
  };
}

/** An example sidecars.json, shown in the bulk import blade. */
export const SIDECAR_EXAMPLE = `{
  "videos": [
    {
      "file": "krabby-patty.mp4",
      "title": "Krabby Patty (archived)",
      "visible": true,
      "source": {
        "platform": "youtube",
        "url": "https://www.youtube.com/watch?v=j8H4pm9Q-Rw",
        "channel": "Original uploader",
        "published": "2019-05-04",
        "notes": "Removed from YouTube; my copy."
      }
    },
    { "youtube": "https://youtu.be/qlCGh33eIFQ", "title": "A link to add and download" }
  ]
}`;
