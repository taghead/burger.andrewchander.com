/**
 * Quests: three at a time, swapped for new ones as they're done. Each pays Bun Bucks
 * (scaled to the stage) and sometimes a card. Pure rules; the Game service counts.
 */
import { POINT_SCALE } from './rules';

export type QuestKind =
  'presses' | 'combo' | 'bosses' | 'events' | 'cards' | 'golden' | 'crits' | 'fever' | 'stages';

export interface Quest {
  id: number;
  kind: QuestKind;
  goal: number;
  progress: number;
}

const TEXT: Record<QuestKind, (g: number) => string> = {
  presses: (g) => `Press ${g.toLocaleString('en')} times`,
  combo: (g) => `Reach a ${g} combo`,
  bosses: (g) => `Beat ${g} boss${g > 1 ? 'es' : ''}`,
  events: (g) => `Clear ${g} stage event${g > 1 ? 's' : ''}`,
  cards: (g) => `Collect ${g} card${g > 1 ? 's' : ''}`,
  golden: (g) => `Catch ${g} golden burger${g > 1 ? 's' : ''}`,
  crits: (g) => `Land ${g} critical hits`,
  fever: (g) => `Hit FEVER ${g} time${g > 1 ? 's' : ''}`,
  stages: (g) => `Clear ${g} stages`,
};

export function questText(q: Quest): string {
  return TEXT[q.kind](q.goal);
}

const KINDS: QuestKind[] = [
  'presses',
  'combo',
  'bosses',
  'events',
  'cards',
  'golden',
  'crits',
  'fever',
  'stages',
];

/** A new quest, sized to the stage, of a kind not already on the list. */
export function newQuest(
  id: number,
  stage: number,
  taken: QuestKind[],
  random = Math.random,
): Quest {
  const free = KINDS.filter((k) => !taken.includes(k) && (k !== 'bosses' || stage >= 20));
  const kind = free[Math.floor(random() * free.length)] ?? 'presses';
  const tier = 1 + Math.floor(stage / 100);
  const goal = {
    presses: 100 * tier + 100,
    combo: Math.min(300, 30 + 20 * tier),
    bosses: 1,
    events: 2 + Math.min(3, tier - 1),
    cards: 3 + tier,
    golden: 2 + tier,
    crits: 10 * tier,
    fever: 1 + Math.floor(tier / 3),
    stages: 10 + 5 * tier,
  }[kind];
  return { id, kind, goal, progress: 0 };
}

/** Bun Bucks for a finished quest. */
export function questReward(q: Quest, stage: number): number {
  const weight = {
    presses: 1,
    combo: 1.5,
    bosses: 3,
    events: 2,
    cards: 2,
    golden: 1.5,
    crits: 1.2,
    fever: 2,
    stages: 1.2,
  }[q.kind];
  return Math.round((60 + stage * 0.8) * weight) * POINT_SCALE;
}

/** Card pack: three cards. */
export const PACK_COST = 20000;
export const PACK_SIZE = 3;
