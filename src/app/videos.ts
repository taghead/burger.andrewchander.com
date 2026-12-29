import { InjectionToken } from '@angular/core';
import rawVideos from './videos.json';

export interface BurgerVideo {
  id: string;
  title: string;
}

/** YouTube video IDs are exactly 11 URL-safe base64 characters. */
export const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;

export const EMBED_ORIGIN = 'https://www.youtube-nocookie.com';

/** Only well-formed, de-duplicated entries make it into the playlist. */
export const VIDEOS: readonly BurgerVideo[] = Object.freeze(
  (rawVideos as BurgerVideo[]).filter(
    (v, i, all) =>
      VIDEO_ID_PATTERN.test(v.id) &&
      typeof v.title === 'string' &&
      all.findIndex((o) => o.id === v.id) === i,
  ),
);

/** The playlist the player uses; a token so tests (or forks) can supply their own. */
export const VIDEO_LIST = new InjectionToken<readonly BurgerVideo[]>('VIDEO_LIST', {
  providedIn: 'root',
  factory: () => VIDEOS,
});

export function embedUrl(id: string): string {
  if (!VIDEO_ID_PATTERN.test(id)) {
    throw new Error('Invalid video id');
  }
  const params = new URLSearchParams({
    autoplay: '1',
    // no loop: a clip plays once and stops; the next one is a press away
    rel: '0',
    iv_load_policy: '3',
    cc_load_policy: '1',
    playsinline: '1',
    // lets the remix turn embeds down (volume commands via postMessage)
    enablejsapi: '1',
  });
  if (typeof location !== 'undefined' && /^https?:$/.test(location.protocol))
    params.set('origin', location.origin);
  return `${EMBED_ORIGIN}/embed/${id}?${params.toString()}`;
}

/**
 * Picks a random index. With a valid `current`, never returns it again (so the
 * same clip never plays twice in a row); with current = -1, any index can win.
 */
export function nextIndex(
  count: number,
  current: number,
  random: () => number = Math.random,
): number {
  if (count <= 1) return 0;
  const roll = (n: number) => Math.min(n - 1, Math.floor(random() * n));
  if (current < 0 || current >= count) return roll(count);
  const pick = roll(count - 1);
  return pick >= current ? pick + 1 : pick;
}
