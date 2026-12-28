/**
 * "Karmatic" shuffling: a shuffle bag instead of independent random picks.
 *
 * - Every clip plays once before any clip plays again (one "round").
 * - A new round never starts with the clip that just played, and the last few
 *   clips of a round are kept out of the start of the next one, so repeats are
 *   always far apart.
 * - Clips added mid-round are slotted in at a random place in what's left;
 *   removed clips simply drop out.
 * - The bag is remembered per browser (localStorage), so a reload or a return
 *   visit carries on where you were instead of starting from scratch.
 *
 * Clips are tracked by id, so a reordered or updated playlist keeps its history.
 */

export interface BagState {
  /** Clips still to play this round, in order. */
  remaining: string[];
  /** Clips already played this round. */
  played: string[];
  /** Most recent plays, newest last (at most HISTORY). */
  recent: string[];
}

const HISTORY = 12;
export const STORAGE_KEY = 'burger.shuffle.v1';

type Random = () => number;

function shuffle<T>(items: T[], random: Random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(random() * (i + 1)));
    const tmp = a[i] as T;
    a[i] = a[j] as T;
    a[j] = tmp;
  }
  return a;
}

/** How many of the latest plays to keep away from the start of a new round. */
export const spacing = (count: number) => Math.min(Math.floor(count / 2), 4);

/** A new round: shuffled, with recently played clips pushed back from the front. */
export function newRound(ids: string[], recent: string[], random: Random = Math.random): string[] {
  const order = shuffle(ids, random);
  const keepAway = new Set(recent.slice(-Math.max(1, spacing(ids.length))));
  if (ids.length < 2) return order;
  const fresh = order.filter((id) => !keepAway.has(id));
  const stale = order.filter((id) => keepAway.has(id));
  // Fresh clips first, then the recently played ones (still shuffled among themselves).
  return [...fresh, ...stale];
}

/** Picks the next clip id and returns it with the updated bag (pure; easy to test). */
export function draw(
  ids: readonly string[],
  state: BagState | null,
  random: Random = Math.random,
): { id: string | null; state: BagState } {
  const unique = [...new Set(ids)];
  const known = new Set(unique);
  const recent = (state?.recent ?? []).filter((id) => known.has(id));
  if (!unique.length) return { id: null, state: { remaining: [], played: [], recent } };
  let played = (state?.played ?? []).filter((id) => known.has(id));
  let remaining = (state?.remaining ?? []).filter((id) => known.has(id) && !played.includes(id));

  // Clips that are new to the bag join the rest of this round at random places.
  const seen = new Set([...remaining, ...played]);
  for (const id of shuffle(
    unique.filter((id) => !seen.has(id)),
    random,
  )) {
    const at = Math.min(remaining.length, Math.floor(random() * (remaining.length + 1)));
    remaining.splice(at, 0, id);
  }
  if (!state) remaining = newRound(unique, recent, random);
  if (!remaining.length) {
    remaining = newRound(unique, recent, random);
    played = [];
  }

  // Never the same clip twice in a row.
  const last = recent.at(-1);
  if (remaining.length > 1 && remaining[0] === last)
    remaining = [remaining[1] as string, remaining[0] as string, ...remaining.slice(2)];

  const id = remaining[0] as string;
  const rest = remaining.slice(1);
  return {
    id,
    state: {
      remaining: rest,
      played: [...played, id],
      recent: [...recent.filter((r) => r !== id), id].slice(-HISTORY),
    },
  };
}

/** Browser storage wrapper: falls back to memory when storage is blocked or broken. */
export class ShuffleBag {
  private memory: BagState | null = null;

  constructor(
    private readonly storage: Pick<Storage, 'getItem' | 'setItem'> | null = typeof localStorage ===
    'undefined'
      ? null
      : safeStorage(),
    private readonly random: Random = Math.random,
  ) {}

  next(ids: readonly string[]): string | null {
    const { id, state } = draw(ids, this.load(), this.random);
    this.save(state);
    return id;
  }

  private load(): BagState | null {
    try {
      const raw = this.storage?.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<BagState>;
        const strings = (v: unknown) =>
          Array.isArray(v)
            ? v.filter((x): x is string => typeof x === 'string').slice(0, 5000)
            : [];
        return {
          remaining: strings(parsed.remaining),
          played: strings(parsed.played),
          recent: strings(parsed.recent),
        };
      }
    } catch {
      /* corrupt or blocked: start over */
    }
    return this.memory;
  }

  private save(state: BagState): void {
    this.memory = state;
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* full or blocked: memory only */
    }
  }
}

function safeStorage(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}
