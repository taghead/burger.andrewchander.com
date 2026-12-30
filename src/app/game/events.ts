/**
 * What keeps the game fresh past stage 300: stage events (boss fights, rush and rhythm
 * challenges, golden rain, double points, mystery boxes), collectible reference cards,
 * critical hits, FEVER and an announcer. Pure rules here; the Game service runs them.
 */

export type EventKind = 'boss' | 'rush' | 'rhythm' | 'rain' | 'double' | 'mystery';

export interface Challenge {
  kind: EventKind;
  /** The stage it started on. */
  n: number;
  title: string;
  blurb: string;
  startedAt: number;
  endsAt: number;
  /** Presses (rush), on-beat presses (rhythm) or boss hit points to reach. */
  goal: number;
  progress: number;
  /** Rhythm: ms between beats. */
  beat?: number;
  /** Boss: its face and name. */
  boss?: { face: string; name: string };
  result?: 'won' | 'lost';
}

/** Which event (if any) a stage brings: a boss every 33rd stage, else most stages something. */
export function stageEvent(n: number): EventKind | null {
  if (n < 6) return null;
  if (n % 33 === 0) return 'boss';
  const pool: (EventKind | null)[] = [
    'rush',
    'rhythm',
    'rain',
    'double',
    'mystery',
    null,
    'rush',
    'rhythm',
  ];
  // a fixed shuffle per stage (so a stage always has the same event)
  const h = (Math.imul(n, 2654435761) >>> 0) % pool.length;
  return pool[h] ?? null;
}

/** A new challenge for stage n. */
export function makeChallenge(
  kind: EventKind,
  n: number,
  now: number,
  o: { bpm: number; face: string; name: string },
): Challenge {
  const base = { kind, n, startedAt: now, progress: 0 };
  switch (kind) {
    case 'boss': {
      const goal = Math.round(40 + n * 0.12);
      return {
        ...base,
        title: `BOSS: ${o.name}`,
        blurb: `Spam to beat it! ${goal} hits in 15 s`,
        endsAt: now + 15000,
        goal,
        boss: { face: o.face, name: o.name },
      };
    }
    case 'rush': {
      const goal = 25 + Math.min(35, Math.floor(n / 20));
      return { ...base, title: 'RUSH!', blurb: `${goal} presses in 6 s`, endsAt: now + 6000, goal };
    }
    case 'rhythm':
      return {
        ...base,
        title: 'ON THE BEAT',
        blurb: 'Press with the pulse: 10 on-beat presses',
        endsAt: now + 9000,
        goal: 10,
        beat: Math.round(60000 / o.bpm),
      };
    case 'rain':
      return {
        ...base,
        title: 'GOLDEN RAIN',
        blurb: 'Catch the golden burgers!',
        endsAt: now + 7000,
        goal: 0,
      };
    case 'double':
      return {
        ...base,
        title: 'DOUBLE POINTS',
        blurb: '×2 for 10 s',
        endsAt: now + 10000,
        goal: 0,
      };
    case 'mystery':
      return { ...base, title: 'MYSTERY BOXES', blurb: 'Pick one!', endsAt: now + 12000, goal: 1 };
  }
}

/** Is this press on a beat (within ±130 ms)? */
export function onBeat(c: Challenge, now: number): boolean {
  if (!c.beat) return false;
  const phase = (now - c.startedAt) % c.beat;
  return phase < 130 || phase > c.beat - 130;
}

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';
export const RARITY_ORDER: readonly Rarity[] = ['common', 'rare', 'epic', 'legendary'];
/** Bun Bucks for a duplicate. */
export const RARITY_VALUE: Record<Rarity, number> = {
  common: 500,
  rare: 1500,
  epic: 4000,
  legendary: 13320,
};

/** A card's rarity. `boost` 1 = events (no commons), 2 = bosses (epic or better). */
export function rollRarity(random: () => number = Math.random, boost: 0 | 1 | 2 = 0): Rarity {
  const r = random() * 100;
  if (boost === 2) return r < 25 ? 'legendary' : 'epic';
  if (boost === 1) return r < 6 ? 'legendary' : r < 30 ? 'epic' : 'rare';
  return r < 3 ? 'legendary' : r < 15 ? 'epic' : r < 40 ? 'rare' : 'common';
}

/** 1 in 50 cards is shiny. */
export function rollShiny(random: () => number = Math.random): boolean {
  return random() < 0.02;
}

/** Chance a plain stage clear drops its card. */
export const CARD_CHANCE = 0.2;

/** Critical hits: 5% of presses, ×5 points. */
export const CRIT_CHANCE = 0.05;
export const CRIT_MULT = 5;

/** FEVER at a 50 combo, and again at every 100 after (150, 250…). 8 s of ×2. */
export const FEVER_MS = 8000;
export function feverAt(combo: number): boolean {
  return combo === 50 || (combo > 50 && combo % 100 === 50);
}

/** The announcer's call for a combo milestone. */
const CALLS: [number, string][] = [
  [10, 'NICE!'],
  [25, 'GREAT!'],
  [50, 'FEVER!'],
  [75, 'AMAZING!'],
  [100, 'UNSTOPPABLE!'],
  [150, 'GODLIKE!'],
  [200, 'BURGER GOD!'],
  [333, 'HALF THE BEAST!'],
  [500, 'LEGENDARY!'],
  [666, 'THE NUMBER OF THE BURGER!'],
  [1000, 'ONE THOUSAND BURGERS!'],
];
export function announcement(combo: number): string | null {
  return CALLS.find(([c]) => c === combo)?.[1] ?? null;
}

/** What a mystery box holds. */
export type BoxPrize = 'bucks' | 'card' | 'fever' | 'rain' | 'pickle';
export function boxPrize(random: () => number = Math.random): BoxPrize {
  const r = random();
  return r < 0.3 ? 'bucks' : r < 0.55 ? 'card' : r < 0.75 ? 'fever' : r < 0.9 ? 'rain' : 'pickle';
}
