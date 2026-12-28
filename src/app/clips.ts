import { Injectable, InjectionToken, inject, signal } from '@angular/core';
import { BurgerVideo, VIDEO_ID_PATTERN, VIDEO_LIST } from './videos';

/** Where an archived clip originally came from (all optional). */
export interface ClipSource {
  platform: string | null;
  url: string | null;
  title: string | null;
  channel: string | null;
  published: string | null;
  notes: string | null;
}

export interface YouTubeClip {
  id: string;
  kind: 'youtube';
  youtubeId: string;
  title: string;
  source: ClipSource | null;
  /** A copy downloaded to this server (played instead of the embed). */
  src?: string;
  mime?: string;
}

export interface UploadClip {
  id: string;
  kind: 'upload';
  /** Relative to <base href>, e.g. uploads/<uuid>.mp4 (not media/: that is where Angular puts its fonts) */
  src: string;
  mime: string;
  title: string;
  source: ClipSource | null;
}

export type Clip = YouTubeClip | UploadClip;

export const PLATFORM_LABELS: Record<string, string> = {
  youtube: 'YouTube',
  tiktok: 'TikTok',
  instagram: 'Instagram',
  twitter: 'Twitter / X',
  facebook: 'Facebook',
  reddit: 'Reddit',
  vimeo: 'Vimeo',
  other: 'another site',
};

const MEDIA =
  /^uploads\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(mp4|webm|mov|ogv)$/;
const MIMES = new Set(['video/mp4', 'video/webm', 'video/quicktime', 'video/ogg']);

const str = (v: unknown, max: number): string | null =>
  typeof v === 'string' && v.trim() && v.length <= max ? v.trim() : null;

function httpUrl(v: unknown): string | null {
  const s = str(v, 2048);
  if (!s) return null;
  try {
    const u = new URL(s);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
  } catch {
    return null;
  }
}

function parseSource(raw: unknown): ClipSource | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const platform = str(r['platform'], 20);
  const published = str(r['published'], 10);
  return {
    platform: platform && platform in PLATFORM_LABELS ? platform : null,
    url: httpUrl(r['url']),
    title: str(r['title'], 200),
    channel: str(r['channel'], 200),
    published: published && /^\d{4}-\d{2}-\d{2}$/.test(published) ? published : null,
    notes: str(r['notes'], 2000),
  };
}

/** Validates one playlist entry from the API; anything malformed is dropped. */
export function parseClip(raw: unknown): Clip | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = str(r['id'], 64);
  const title = str(r['title'], 200);
  if (!id || !title) return null;
  const source = parseSource(r['source']);
  const src = typeof r['src'] === 'string' && MEDIA.test(r['src']) ? r['src'] : null;
  const mime = MIMES.has(String(r['mime'])) ? String(r['mime']) : null;
  if (
    r['kind'] === 'youtube' &&
    typeof r['youtubeId'] === 'string' &&
    VIDEO_ID_PATTERN.test(r['youtubeId'])
  ) {
    const clip: YouTubeClip = { id, kind: 'youtube', youtubeId: r['youtubeId'], title, source };
    if (src && mime) Object.assign(clip, { src, mime });
    return clip;
  }
  if (r['kind'] === 'upload' && src && mime)
    return { id, kind: 'upload', src, mime, title, source };
  return null;
}

export const fromBundled = (v: BurgerVideo): YouTubeClip => ({
  id: v.id,
  kind: 'youtube',
  youtubeId: v.id,
  title: v.title,
  source: null,
});

/** Where the server's playlist lives; null means "built-in list only" (tests use this). */
export const PLAYLIST_URL = new InjectionToken<string | null>('PLAYLIST_URL', {
  providedIn: 'root',
  factory: () => new URL('api/videos', document.baseURI).href,
});

/**
 * The playlist: the built-in list straight away, replaced by the server's list
 * (GET api/videos) when the self-hosted API is running. Static hosting (GitHub
 * Pages) and the plain container simply keep the built-in list.
 */
@Injectable({ providedIn: 'root' })
export class PlaylistService {
  private readonly bundled = inject(VIDEO_LIST);
  private readonly url = inject(PLAYLIST_URL);
  readonly clips = signal<readonly Clip[]>(this.bundled.map(fromBundled));
  readonly fromServer = signal(false);

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    if (!this.url) return;
    try {
      const res = await fetch(this.url, {
        headers: { Accept: 'application/json' },
        credentials: 'same-origin',
        signal: AbortSignal.timeout(4000),
      });
      if (!res.ok || !(res.headers.get('content-type') ?? '').includes('application/json')) return;
      const data: unknown = await res.json();
      const list = Array.isArray((data as { videos?: unknown })?.videos)
        ? ((data as { videos: unknown[] }).videos.map(parseClip).filter(Boolean) as Clip[])
        : [];
      if (list.length) {
        this.clips.set(list);
        this.fromServer.set(true);
      }
    } catch {
      /* no API here: keep the built-in list */
    }
  }
}
