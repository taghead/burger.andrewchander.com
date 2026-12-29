import { BW_TONES, TONES, nextTone } from './tones';

describe('black-and-white tones', () => {
  it('has several tones, each a CSS filter chain', () => {
    expect(TONES.length).toBeGreaterThanOrEqual(8);
    for (const t of TONES) expect(BW_TONES[t]).toMatch(/^grayscale\(1\)/);
  });

  it('never picks the same tone twice in a row', () => {
    let t = nextTone('silver');
    for (let k = 0; k < 50; k++) {
      const next = nextTone(t);
      expect(next).not.toBe(t);
      t = next;
    }
    expect(nextTone('silver', () => 0)).toBe(TONES[1]);
  });
});
