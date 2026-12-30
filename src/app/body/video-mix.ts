import { Injectable, computed, effect, inject } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { Game } from '../game/game';
import { multiplier } from '../game/rules';
import { Genre } from '../game/art';
import { MAX_SAMPLES, Remix } from '../remix/remix';
import { Visualizer } from '../visualizer/visualizer.service';
import { Detective } from '../case/detective';

/** Videos play this loud to begin with (0–1): quieter than full, so the site's sounds sit on top. */
export const BASE_VOLUME = 0.45;
/** At a full remix the videos fall to this (0–1). */
export const REMIX_FLOOR = 0.05;

/**
 * Video volume: the base level, turned down as the remix fills up (its strength and its
 * sample bank), and 0 while a cutscene is on screen.
 */
export function mixVolume(remixLevel: number, samples: number, cutscene: boolean): number {
  if (cutscene) return 0;
  const fill = Math.min(1, remixLevel * 0.7 + (samples / MAX_SAMPLES) * 0.3);
  return +(BASE_VOLUME - (BASE_VOLUME - REMIX_FLOOR) * fill).toFixed(3);
}

const GENRE_SPEED: Record<Genre, number> = {
  house: 1,
  eurobeat: 1.15,
  chiptune: 1.1,
  jazz: 1,
  synthwave: 0.95,
  metal: 1.2,
  choir: 0.92,
  lofi: 0.88,
  ragtime: 1.12,
  western: 0.95,
  horror: 0.8,
  taiko: 1,
  rock: 1.1,
  acidjazz: 1.05,
  adventure: 1.05,
  twilight: 0.85,
  monks: 0.9,
  altmetal: 1.25,
  groovemetal: 1.1,
  hiphopfunk: 1,
  gfunk: 0.9,
  edm: 1.15,
  hardstyle: 1.3,
};

/**
 * Playback speed from the stage and the mood: the stage's genre sets the pace, a hot
 * combo speeds things up (hype), the story's darker acts slow them down (dread), and a
 * friend gone to the night shift slows them a little more (grief). 0.5–2.
 */
export function mixRate(m: { genre: Genre; act: number; mult: number; grief: boolean }): number {
  let r = GENRE_SPEED[m.genre];
  if (m.mult >= 5) r *= 1.35;
  else if (m.mult >= 3) r *= 1.18;
  r *= [1, 1, 0.95, 0.88, 0.8][Math.min(4, Math.max(0, m.act))]!;
  if (m.grief) r *= 0.92;
  return +Math.min(2, Math.max(0.5, r)).toFixed(2);
}

/** YouTube only takes these speeds. */
export const YT_RATES = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2] as const;
export function nearestYtRate(r: number): number {
  return YT_RATES.reduce((a, b) => (Math.abs(b - r) < Math.abs(a - r) ? b : a));
}

/** Videos this service muted for a cutscene (so it only unmutes those). */
const MUTED_BY_US = 'burgerMuted';

/**
 * One place that sets every video's volume, mute and speed: the main player, archived
 * (local) clips, pile-up windows and YouTube embeds (through their player API, so the
 * embeds carry enablejsapi=1). Re-applied every couple of seconds so embeds that load
 * later get the same settings.
 */
@Injectable({ providedIn: 'root' })
export class VideoMix {
  private readonly game = inject(Game);
  private readonly remix = inject(Remix);
  private readonly visualizer = inject(Visualizer);
  private readonly doc = inject(DOCUMENT);
  private readonly detective = inject(Detective);

  /** A visual-novel chapter, a choice or trial, or the opening story is on screen. */
  /** A chapter, choice or trial, the opening story, or the detective game is on screen. */
  readonly cutscene = computed(
    () => this.game.chapter() !== null || this.game.stage() === 'story' || this.detective.active(),
  );
  readonly volume = computed(() =>
    mixVolume(this.remix.level(), this.remix.live() ? this.remix.samples() : 0, this.cutscene()),
  );
  readonly rate = computed(() => {
    if (!this.game.playing()) return 1;
    return mixRate({
      genre: this.game.scene()?.genre ?? 'house',
      act: this.game.act(),
      mult: multiplier(this.game.combo()),
      grief: this.game.crew().some((c) => c.away),
    });
  });

  constructor() {
    effect(() => this.apply(this.volume(), this.cutscene(), this.rate()));
    // Catch players that appear later (new clips, pop-out windows, embeds still loading).
    setInterval(() => this.apply(this.volume(), this.cutscene(), this.rate()), 2000);
  }

  private apply(volume: number, mute: boolean, rate: number): void {
    this.visualizer.setVideoVolume(mute ? 0 : 1);
    for (const v of this.doc.querySelectorAll<HTMLVideoElement>(
      'app-body video, .pile-window video',
    )) {
      v.volume = volume;
      if (mute && !v.muted) {
        v.muted = true;
        v.dataset[MUTED_BY_US] = '1';
      } else if (!mute && v.dataset[MUTED_BY_US]) {
        v.muted = false;
        delete v.dataset[MUTED_BY_US];
      }
      v.preservesPitch = false; // like a turntable: faster is higher, slower is lower
      if (Math.abs(v.playbackRate - rate) > 0.001) v.playbackRate = rate;
    }
    const yt = nearestYtRate(rate);
    for (const f of this.doc.querySelectorAll<HTMLIFrameElement>(
      'iframe[src*="youtube-nocookie.com"]',
    )) {
      const send = (func: string, args: unknown[] = []) =>
        f.contentWindow?.postMessage(
          JSON.stringify({ event: 'command', func, args }),
          'https://www.youtube-nocookie.com',
        );
      send('setVolume', [Math.round(volume * 100)]);
      send(mute ? 'mute' : 'unMute');
      send('setPlaybackRate', [yt]);
    }
  }
}
