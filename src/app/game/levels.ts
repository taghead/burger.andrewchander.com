/**
 * The burger game's stages. The first five are hand-made POV scenes (the story's
 * chapters are tied to them); stages 6 to 1000 are generated from reference themes:
 * each gets one of the five scenes, the theme's colours and motif, a themed name, POV
 * line and parody tagline (every stage a new reference, from refs.ts), a zodiac decan, and
 * its reference for the console. Premise-level, original art. Stages are short: a few
 * seconds of spamming each.
 */

import { REFS } from './refs';
import { Art, Genre, styleFor } from './art';

export type SceneId = 'grill' | 'drive' | 'desk' | 'dungeon' | 'cockpit';

export interface Level {
  /** 'grill'…'cockpit' for the first five, 's6'…'s1000' after. */
  id: string;
  n: number;
  name: string;
  /** Which POV scene it's drawn as. */
  base: SceneId;
  pov: string;
  /** Lifetime points needed to reach it. */
  unlockAt: number;
  videos: string;
  press: string;
  tagline: string;
  ref: { work: string; note: string };
  /** Colour shift for the scene (degrees) and a floating motif. */
  hue: number;
  motif: string;
  /** Hand-made or a milestone: gets the big level-up banner. */
  big: boolean;
  /** The reference's art style and music genre (genre-level only). */
  art: Art;
  genre: Genre;
}

export const STAGE_COUNT = 1000;

const VIDEOS: Record<SceneId, { videos: string; press: string }> = {
  grill: { videos: 'thought clouds', press: 'flips a patty' },
  drive: { videos: 'roadside signs', press: 'turns the wheel' },
  desk: { videos: 'windows on an old desktop', press: 'hammers the keyboard' },
  dungeon: { videos: 'system windows', press: 'swings your sword' },
  cockpit: { videos: 'hex HUD panels', press: 'fires and syncs' },
};

const HANDMADE: Omit<
  Level,
  'videos' | 'press' | 'hue' | 'motif' | 'big' | 'base' | 'art' | 'genre'
>[] = [
  {
    id: 'grill',
    n: 1,
    name: 'The Grill',
    pov: 'POV: you’re the fry cook on the lunch rush',
    unlockAt: 0,
    tagline: 'Order up! The lunch rush never ends.',
    ref: {
      work: 'Overcooked and fry-cook cartoons',
      note: 'a frantic kitchen, flipping patties to order',
    },
  },
  {
    id: 'drive',
    n: 2,
    name: 'The Drive Home',
    pov: 'POV: driving home at night, mountain pass, no brakes',
    unlockAt: 600,
    tagline: 'Eurobeat intensifies. Drift through every corner.',
    ref: {
      work: 'Initial D and OutRun',
      note: 'night-time mountain drifting, eurobeat, the open road',
    },
  },
  {
    id: 'desk',
    n: 3,
    name: 'The Desk at 3 a.m.',
    pov: 'POV: one more video before bed (it’s 3 a.m.)',
    unlockAt: 1500,
    tagline: 'Present day. Present burger. Let’s all love burgers.',
    ref: {
      work: 'Serial Experiments Lain',
      note: '"Present day, present time", the glow of an old computer at night',
    },
  },
  {
    id: 'dungeon',
    n: 4,
    name: 'The Dungeon',
    pov: 'POV: a gate opened under the drive-thru',
    unlockAt: 2800,
    tagline: '[A gate has opened] Rank: E. Monster: burger.',
    ref: {
      work: 'Tower Dungeon, Dungeon Odyssey and gate-and-hunter manhwa',
      note: 'gates, system windows, climbing floor by floor',
    },
  },
  {
    id: 'cockpit',
    n: 5,
    name: 'The Cockpit',
    pov: 'POV: you finally got in the burger',
    unlockAt: 4500,
    tagline: 'Sync ratio rising. You mustn’t run away (from lunch).',
    ref: {
      work: 'Neon Genesis Evangelion',
      note: 'the cockpit, hex-grid displays, sync ratios, "get in the robot"',
    },
  },
];

const PREFIXES = [
  '',
  'Midnight',
  'Haunted',
  'Golden',
  'Endless',
  'Rusted',
  'Silent',
  'Neon',
  'Last',
];

/** The zodiac: twelve signs, three decans each, four elements of three signs. */
export const SIGNS = [
  { name: 'Aries', glyph: '♈', element: 'fire' },
  { name: 'Taurus', glyph: '♉', element: 'earth' },
  { name: 'Gemini', glyph: '♊', element: 'air' },
  { name: 'Cancer', glyph: '♋', element: 'water' },
  { name: 'Leo', glyph: '♌', element: 'fire' },
  { name: 'Virgo', glyph: '♍', element: 'earth' },
  { name: 'Libra', glyph: '♎', element: 'air' },
  { name: 'Scorpio', glyph: '♏', element: 'water' },
  { name: 'Sagittarius', glyph: '♐', element: 'fire' },
  { name: 'Capricorn', glyph: '♑', element: 'earth' },
  { name: 'Aquarius', glyph: '♒', element: 'air' },
  { name: 'Pisces', glyph: '♓', element: 'water' },
] as const;
const ELEMENT_HUE = { fire: -15, earth: 40, air: 10, water: 190 } as const;
const ROMAN = ['I', 'II', 'III'] as const;

/** Stage n's sign and decan: every three stages are one decan (Aries I, II, III, Taurus I…). */
export function zodiac(n: number): {
  sign: (typeof SIGNS)[number];
  decan: 1 | 2 | 3;
  label: string;
} {
  const k = Math.max(0, n - 1);
  const sign = SIGNS[Math.floor(k / 3) % 12]!;
  const decan = ((k % 3) + 1) as 1 | 2 | 3;
  return { sign, decan, label: `${sign.glyph} ${sign.name} · decan ${ROMAN[decan - 1]}` };
}

/**
 * How far the ritual in the background has come (0–5), by numbers of three: it begins
 * at 33, then 111, 333, 666 and 999. Implied only: candles, chalk, robed shapes.
 */
export function ritualTier(n: number): number {
  return [33, 111, 333, 666, 999].filter((t) => n >= t).length;
}

/** Milestones: multiples of 33, every 111, 666, and the last stage. */
export function isMilestone(n: number): boolean {
  return n % 33 === 0 || n % 111 === 0 || n === 666 || n === STAGE_COUNT;
}

const POV: Record<SceneId, (place: string) => string> = {
  grill: (p) => `POV: on the grill at the ${p}`,
  drive: (p) => `POV: driving to the ${p}`,
  desk: (p) => `POV: 3 a.m. at a desk in the ${p}`,
  dungeon: (p) => `POV: a gate opened under the ${p}`,
  cockpit: (p) => `POV: strapped into the ${p}`,
};

/** Points to clear stage n (n ≥ 6) once you've reached it: a few seconds of spamming. */
export function stageLength(n: number): number {
  // grows a little, then stays short (there's always a next thing within seconds)
  return Math.min(220, 40 + Math.floor(1.5 * (n - 6))) * 10;
}

const HANDMADE_STYLE: Record<SceneId, { art: Art; genre: Genre }> = {
  grill: { art: 'toon', genre: 'house' },
  drive: { art: 'anime', genre: 'eurobeat' },
  desk: { art: 'neon', genre: 'synthwave' },
  dungeon: { art: 'anime', genre: 'rock' },
  cockpit: { art: 'anime', genre: 'choir' },
};

function generate(): Level[] {
  const levels: Level[] = HANDMADE.map((h) => ({
    ...h,
    base: h.id as SceneId,
    ...VIDEOS[h.id as SceneId],
    hue: 0,
    motif: '',
    big: true,
    ...HANDMADE_STYLE[h.id as SceneId],
  }));
  let at = HANDMADE[HANDMADE.length - 1]!.unlockAt;
  for (let n = 6; n <= STAGE_COUNT; n++) {
    at += stageLength(n);
    if (n === STAGE_COUNT) {
      levels.push({
        id: `s${n}`,
        n,
        name: 'The Machine',
        base: 'grill',
        pov: 'POV: you are the button now',
        unlockAt: at,
        ...VIDEOS.grill,
        tagline: 'Stage 1000. There is no stage 1001. Consume another.',
        ref: { work: 'an original ending', note: 'every stage before it, all at once' },
        hue: 0,
        motif: '⚙️',
        big: true,
        art: 'noir',
        genre: 'horror',
      });
      break;
    }
    const k = n - 6;
    const r = REFS[k % REFS.length]!;
    const round = Math.floor(k / REFS.length);
    const z = zodiac(n);
    const place = `${round ? `${PREFIXES[round % PREFIXES.length]} ` : ''}${r.place}`;
    levels.push({
      id: `s${n}`,
      n,
      name: `${place}${round ? ` ${ROMAN[round % 3]}` : ''}`,
      base: r.base,
      pov: POV[r.base](place),
      unlockAt: at,
      ...VIDEOS[r.base],
      tagline: r.tagline,
      ref: { work: r.work, note: r.note },
      hue: ELEMENT_HUE[z.sign.element] + (z.decan - 2) * 12,
      motif: r.motif,
      big: isMilestone(n),
      ...styleFor(r.work, r.base),
    });
  }
  return levels;
}

export const LEVELS: readonly Level[] = generate();

/** The highest stage reached with this many lifetime points (binary search). */
export function levelFor(xp: number): Level {
  let lo = 0;
  let hi = LEVELS.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (LEVELS[mid]!.unlockAt <= xp) lo = mid;
    else hi = mid - 1;
  }
  return LEVELS[lo]!;
}

export function levelById(id: string): Level | undefined {
  if (/^s\d+$/.test(id)) return LEVELS[Number(id.slice(1)) - 1];
  return LEVELS.find((l) => l.id === id);
}

/** Progress (0–1) towards the next stage; null at the top. */
export function progress(xp: number): { next: Level; fraction: number } | null {
  const current = levelFor(xp);
  const next = LEVELS[current.n];
  if (!next) return null;
  return {
    next,
    fraction: Math.min(1, (xp - current.unlockAt) / (next.unlockAt - current.unlockAt)),
  };
}
