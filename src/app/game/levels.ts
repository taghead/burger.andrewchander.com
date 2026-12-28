/**
 * The burger game's levels: each is a POV scene with its own reference (premise-level,
 * no spoilers, original art), its own way of reacting to a press, and its own way of
 * showing the videos. Lifetime points unlock them.
 */

export type SceneId = 'grill' | 'drive' | 'desk' | 'dungeon' | 'cockpit';

export interface Level {
  id: SceneId;
  n: number;
  name: string;
  /** What you're doing, POV-style. */
  pov: string;
  /** Lifetime points needed to unlock it. */
  unlockAt: number;
  /** How the videos appear in this scene. */
  videos: string;
  /** What a press does here. */
  press: string;
  /** The level-up banner's subtitle (a parody nod). */
  tagline: string;
  /** The reference, for the console. */
  ref: { work: string; note: string };
}

export const LEVELS: readonly Level[] = [
  {
    id: 'grill',
    n: 1,
    name: 'The Grill',
    pov: 'POV: you’re the fry cook on the lunch rush',
    unlockAt: 0,
    videos: 'thought clouds',
    press: 'flips a patty',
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
    unlockAt: 200,
    videos: 'roadside signs',
    press: 'turns the wheel',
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
    unlockAt: 800,
    videos: 'windows on an old desktop',
    press: 'hammers the keyboard',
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
    unlockAt: 2500,
    videos: 'system windows',
    press: 'swings your sword',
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
    unlockAt: 7000,
    videos: 'hex HUD panels',
    press: 'fires and syncs',
    tagline: 'Sync ratio rising. You mustn’t run away (from lunch).',
    ref: {
      work: 'Neon Genesis Evangelion',
      note: 'the cockpit, hex-grid displays, sync ratios, "get in the robot"',
    },
  },
];

/** The highest level unlocked by this many lifetime points. */
export function levelFor(xp: number): Level {
  return [...LEVELS].reverse().find((l) => xp >= l.unlockAt) ?? LEVELS[0]!;
}

/** Progress (0–1) towards the next level, and its threshold; null at the top. */
export function progress(xp: number): { next: Level; fraction: number } | null {
  const current = levelFor(xp);
  const next = LEVELS.find((l) => l.unlockAt > current.unlockAt);
  if (!next) return null;
  return {
    next,
    fraction: Math.min(1, (xp - current.unlockAt) / (next.unlockAt - current.unlockAt)),
  };
}
