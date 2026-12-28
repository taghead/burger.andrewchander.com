import { Recent, fresh } from './karma';

describe('karmatic variety for the extras', () => {
  afterEach(() => localStorage.removeItem('burger.test.recent'));

  it('picks something not seen lately', () => {
    const items = ['a', 'b', 'c', 'd'];
    for (let i = 0; i < 20; i++) {
      expect(['c', 'd']).toContain(
        fresh(
          items,
          ['a', 'b'],
          (x) => x,
          () => (i * 0.13) % 1,
        ),
      );
    }
  });

  it('falls back sensibly when everything is recent', () => {
    expect(
      fresh(
        ['a', 'b'],
        ['a', 'b'],
        (x) => x,
        () => 0,
      ),
    ).toBe('a');
    expect(fresh(['a'], ['a'], (x) => x)).toBe('a');
  });

  it('cycles through everything before anything repeats', () => {
    const items = Array.from({ length: 10 }, (_, i) => `x${i}`);
    const recent = new Recent('burger.test.recent', items.length - 1);
    const seen: string[] = [];
    for (const _ of items) {
      void _;
      const pick = fresh(items, recent.list, (x) => x, Math.random)!;
      recent.push(pick);
      seen.push(pick);
    }
    expect(new Set(seen).size).toBe(items.length);
  });

  it('remembers across visits, up to its size', () => {
    const a = new Recent('burger.test.recent', 3);
    for (const v of ['1', '2', '3', '4', '2']) a.push(v);
    expect(a.list).toEqual(['3', '4', '2']);
    expect(new Recent('burger.test.recent', 3).list).toEqual(['3', '4', '2']);
  });
});
