/**
 * "Karmatic" variety for the extras (moments, captions, ads, mascot lines, meetings):
 * remember what played recently, per browser, and prefer things that haven't.
 */

/** Recent picks may be given as one value, a list, or nothing. */
export type RecentPicks = string | readonly string[] | null | undefined;

export function asList(recent: RecentPicks): readonly string[] {
  if (!recent) return [];
  return typeof recent === 'string' ? [recent] : recent;
}

/**
 * A random item that isn't in `recent`. If everything is recent, falls back to
 * anything but the most recent one (and to anything at all for a single item).
 */
export function fresh<T>(
  items: readonly T[],
  recent: RecentPicks,
  key: (item: T) => string,
  random: () => number = Math.random,
): T | undefined {
  const seen = asList(recent);
  let pool = items.filter((i) => !seen.includes(key(i)));
  if (!pool.length) pool = items.filter((i) => key(i) !== seen[seen.length - 1]);
  if (!pool.length) pool = [...items];
  return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
}

/** A short, remembered list of the last few picks of one kind. */
export class Recent {
  private items: string[];

  constructor(
    private readonly key: string,
    private readonly size: number,
  ) {
    this.items = Recent.load(key).slice(-size);
  }

  get list(): readonly string[] {
    return this.items;
  }

  push(value: string): void {
    this.items = [...this.items.filter((v) => v !== value), value].slice(-this.size);
    try {
      localStorage.setItem(this.key, JSON.stringify(this.items));
    } catch {
      /* not remembered across visits, fine */
    }
  }

  private static load(key: string): string[] {
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
      return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
    } catch {
      return [];
    }
  }
}
