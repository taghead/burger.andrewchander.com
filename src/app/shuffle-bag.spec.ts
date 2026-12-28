import fc from 'fast-check';
import { BagState, STORAGE_KEY, ShuffleBag, draw, spacing } from './shuffle-bag';

const ids = (n: number) => Array.from({ length: n }, (_, i) => `clip${i}`);

/** Draws `times` clips from a fresh bag with a seeded random source. */
function plays(list: string[], times: number, seed: number): string[] {
  const random = fc.sample(fc.double({ min: 0, max: 0.999999, noNaN: true }), {
    seed,
    numRuns: times * 4 + 10,
  });
  let i = 0;
  const rnd = () => random[i++ % random.length] ?? 0.5;
  let state: BagState | null = null;
  const out: string[] = [];
  for (let t = 0; t < times; t++) {
    const r = draw(list, state, rnd);
    state = r.state;
    out.push(r.id!);
  }
  return out;
}

describe('shuffle bag (karmatic shuffle)', () => {
  it('plays every clip once before any clip repeats', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 40 }),
        fc.integer(),
        fc.integer({ min: 1, max: 4 }),
        (n, seed, rounds) => {
          const seq = plays(ids(n), n * rounds, seed);
          for (let r = 0; r < rounds; r++) {
            expect(new Set(seq.slice(r * n, (r + 1) * n)).size).toBe(n);
          }
        },
      ),
    );
  });

  it('keeps repeats far apart, even across rounds', () => {
    fc.assert(
      fc.property(fc.integer({ min: 2, max: 30 }), fc.integer(), (n, seed) => {
        const seq = plays(ids(n), n * 5, seed);
        const last = new Map<string, number>();
        seq.forEach((id, i) => {
          if (last.has(id)) expect(i - last.get(id)!).toBeGreaterThanOrEqual(spacing(n) + 1);
          last.set(id, i);
        });
      }),
    );
  });

  it('never plays the same clip twice in a row', () => {
    fc.assert(
      fc.property(fc.integer({ min: 2, max: 10 }), fc.integer(), (n, seed) => {
        const seq = plays(ids(n), 60, seed);
        for (let i = 1; i < seq.length; i++) expect(seq[i]).not.toBe(seq[i - 1]);
      }),
    );
  });

  it('slots new clips into the current round and drops removed ones', () => {
    let state: BagState | null = null;
    const first = ids(5);
    const seen: string[] = [];
    for (let i = 0; i < 2; i++) {
      const r = draw(first, state);
      state = r.state;
      seen.push(r.id!);
    }
    // Remove one clip that hasn't played yet, add two new ones.
    const unplayed = first.find((id) => !seen.includes(id))!;
    const next = [...first.filter((id) => id !== unplayed), 'new1', 'new2'];
    const rest: string[] = [];
    for (let i = 0; i < next.length - seen.length; i++) {
      const r = draw(next, state);
      state = r.state;
      rest.push(r.id!);
    }
    expect(rest).not.toContain(unplayed);
    expect(rest).toEqual(expect.arrayContaining(['new1', 'new2']));
    expect(new Set([...seen, ...rest]).size).toBe(next.length);
  });

  it('handles empty and single-clip playlists', () => {
    expect(draw([], null).id).toBeNull();
    let state: BagState | null = null;
    for (let i = 0; i < 3; i++) {
      const r = draw(['only'], state);
      state = r.state;
      expect(r.id).toBe('only');
    }
  });

  it('remembers the bag in storage and survives bad stored data', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    };
    const list = ids(4);
    const a = new ShuffleBag(storage);
    const firstTwo = [a.next(list), a.next(list)];
    // A new page load (new ShuffleBag) continues the same round.
    const b = new ShuffleBag(storage);
    const lastTwo = [b.next(list), b.next(list)];
    expect(new Set([...firstTwo, ...lastTwo]).size).toBe(4);

    store.set(STORAGE_KEY, '{not json');
    expect(list).toContain(new ShuffleBag(storage).next(list));
    store.set(
      STORAGE_KEY,
      JSON.stringify({ remaining: [1, null, 'clip2'], played: 'x', recent: {} }),
    );
    expect(list).toContain(new ShuffleBag(storage).next(list));

    const blocked = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    const c = new ShuffleBag(blocked);
    expect(new Set([c.next(list), c.next(list), c.next(list), c.next(list)]).size).toBe(4);
  });
});
