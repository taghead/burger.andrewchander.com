/**
 * The burger game's rules, as plain functions (easy to test and to tune).
 *
 * Every press of Consume Another scores points; pressing fast builds a combo that
 * multiplies them. A run lasts while the combo holds; the best run is the high
 * score. Points are also Bun Bucks, spent in the shop on upgrades and button skins.
 * Now and then a golden burger floats by: catch it for a power-up.
 */

export type Stage = 'intro1' | 'intro3' | 'story' | 'play' | 'off';
export type UpgradeId = 'spatula' | 'grill' | 'sauce' | 'magnet';
export type SkinId = 'classic' | 'gold' | 'neon' | 'pixel' | 'salad';
export type PowerUp = 'frenzy' | 'sauce-rush' | 'jackpot';

export interface Upgrade {
  id: UpgradeId;
  name: string;
  /** What one level does. */
  effect: string;
  base: number;
  growth: number;
  max: number;
}

export const UPGRADES: readonly Upgrade[] = [
  {
    id: 'spatula',
    name: 'Bigger Spatula',
    effect: '+1 point per press',
    base: 25,
    growth: 1.6,
    max: 20,
  },
  {
    id: 'grill',
    name: 'Grill Assistant',
    effect: '+1 Bun Buck every second, even idle',
    base: 100,
    growth: 1.8,
    max: 10,
  },
  {
    id: 'sauce',
    name: 'Combo Sauce',
    effect: 'combos last a little longer between presses',
    base: 60,
    growth: 2,
    max: 5,
  },
  {
    id: 'magnet',
    name: 'Cheese Magnet',
    effect: 'golden burgers turn up more often',
    base: 80,
    growth: 2,
    max: 6,
  },
];

export interface Skin {
  id: SkinId;
  name: string;
  cost: number;
}

export const SKINS: readonly Skin[] = [
  { id: 'classic', name: 'Classic blue-grey', cost: 0 },
  { id: 'gold', name: 'Solid gold', cost: 3000 },
  { id: 'neon', name: 'Neon arcade', cost: 5000 },
  { id: 'pixel', name: '8-bit', cost: 8000 },
  { id: 'salad', name: 'Salad (why?)', cost: 10000 },
];

export const POWERUPS: Record<PowerUp, { name: string; detail: string; ms: number }> = {
  frenzy: { name: 'Burger Frenzy', detail: '×3 points', ms: 10000 },
  'sauce-rush': { name: 'Sauce Rush', detail: 'combo never drops', ms: 12000 },
  jackpot: { name: 'Jackpot Patty', detail: 'a pile of Bun Bucks', ms: 0 },
};

/** Price of the next level of an upgrade (levels start at 0). */
export function upgradeCost(u: Upgrade, level: number): number {
  return Math.round(u.base * u.growth ** level) * PRICE_SCALE;
}

/** How long (ms) between presses still counts as a combo. */
export function comboWindow(sauceLevel: number): number {
  return 700 + 150 * sauceLevel;
}

/** The combo multiplier: ×1, then +0.5 for every 5 presses in a row, up to ×6. */
export function multiplier(combo: number): number {
  return Math.min(6, 1 + Math.floor(Math.max(0, combo - 1) / 5) * 0.5);
}

/** Every press is worth 20× what it used to be (big numbers); stages and prices scale to match. */
export const POINT_SCALE = 20;
/** Stage thresholds and prices scale by less than points, so progress is twice as quick. */
export const PRICE_SCALE = 10;

/** Points for one press. */
export function pointsFor(combo: number, spatulaLevel: number, frenzy: boolean): number {
  return Math.round((1 + spatulaLevel) * multiplier(combo) * (frenzy ? 3 : 1)) * POINT_SCALE;
}

/** Chance (0–1) that a press brings a golden burger. */
export function goldenChance(magnetLevel: number): number {
  return Math.min(0.08, 0.02 + 0.01 * magnetLevel);
}

/** Bun Bucks for the jackpot power-up. */
export function jackpot(spatulaLevel: number): number {
  return 50 * (1 + spatulaLevel) * POINT_SCALE;
}

/** A friendly number: 1,234 or 1.2M. */
export function fmt(n: number): string {
  if (n >= 1e12) return `${(n / 1e12).toFixed(2)}T`;
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e5) return `${(n / 1e3).toFixed(1)}K`;
  return Math.floor(n).toLocaleString('en');
}

/** The story that plays after the first three presses (original; skippable). */
export const STORY: readonly {
  art: 'glow' | 'dark' | 'lone' | 'button' | 'horde';
  text: string;
}[] = [
  {
    art: 'glow',
    text: 'Long ago, in the Age of Grills, the Great Burger kept the whole world fed.',
  },
  {
    art: 'dark',
    text: 'Then the Salad Lords came. The grills went cold, and the burgers fell silent.',
  },
  { art: 'lone', text: 'One burger remained, waiting for a hand worthy of the button.' },
  { art: 'button', text: 'You pressed it three times. The prophecy is clear.' },
  { art: 'horde', text: 'Now… CONSUME. Faster than anyone ever has. The high score awaits.' },
];
