import fc from 'fast-check';
import { Clip } from '../clips';
import { CAPTIONS, CHANCE, EFFECTS, pickEffect, themedEffect } from './pick';

const clip = (title: string, notes: string | null = null): Clip => ({
  id: '1',
  kind: 'youtube',
  youtubeId: 'dQw4w9WgXcQ',
  title,
  source: notes
    ? { platform: null, url: null, title: null, channel: null, published: null, notes }
    : null,
});

describe('burger moments', () => {
  it('matches moments to the clip', () => {
    expect(themedEffect(clip("Japanese McDonald's commercial: Burgers / IT horror film"))).toBe(
      'creep',
    );
    expect(themedEffect(clip('Squidward dances to hamburger, cheeseburger'))).toBe('dance');
    expect(themedEffect(clip('borgir™'))).toBe('explode');
    expect(themedEffect(clip('plain', 'an old TV advert'))).toBe('commercial');
    expect(themedEffect(clip('nothing special here'))).toBeNull();
  });

  it('fires about half the time, never the same moment twice in a row', () => {
    fc.assert(
      fc.property(
        fc.array(fc.double({ min: 0, max: 0.9999, noNaN: true }), { minLength: 3, maxLength: 3 }),
        fc.constantFrom(null, ...EFFECTS),
        (rolls, last) => {
          let i = 0;
          const kind = pickEffect(clip('borgir'), last, () => rolls[i++] ?? 0);
          if ((rolls[0] ?? 0) >= CHANCE) expect(kind).toBeNull();
          else {
            expect(kind).not.toBeNull();
            expect(kind).not.toBe(last);
          }
        },
      ),
    );
  });

  it('has captions for every moment', () => {
    for (const e of EFFECTS) expect(CAPTIONS[e].length).toBeGreaterThan(0);
  });
});
