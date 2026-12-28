import { maxWindows, overlaps, place, windowSize } from './pileup';

describe('pile-up placement', () => {
  const viewport = { w: 1280, h: 800 };
  const size = windowSize(viewport.w);

  it('keeps clear of the main player', () => {
    const main = { x: 280, y: 150, w: 720, h: 405 };
    for (let i = 0; i < 30; i++)
      expect(overlaps(place(size, viewport, { windows: [], main }, false), main)).toBe(false);
  });

  it('finds a thin strip of free space (flush against the player)', () => {
    // only a few pixels of room under the player: the exact case seen in a browser
    const main = { x: 280, y: 172, w: 720, h: 405 };
    const r = place({ w: 307, h: 201 }, viewport, { windows: [], main }, false);
    expect(overlaps(r, main)).toBe(false);
  });

  it('shrinks the window rather than cover the player when space is tight', () => {
    const tight = { w: 1280, h: 720 };
    const main = { x: 280, y: 172, w: 720, h: 405 };
    const r = place(windowSize(tight.w), tight, { windows: [], main }, false);
    expect(overlaps(r, main)).toBe(false);
    expect(r.w).toBeLessThan(windowSize(tight.w).w);
  });

  it('keeps clear of other windows while there is room', () => {
    // a fixed random sequence, so the test is repeatable
    let seed = 7;
    const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const taken: { x: number; y: number; w: number; h: number }[] = [];
    for (let i = 0; i < 4; i++) {
      const r = place(size, viewport, { windows: taken }, false, random);
      expect(taken.some((t) => overlaps(r, t))).toBe(false);
      taken.push(r);
    }
  });

  it('stays on screen and below the header', () => {
    for (let i = 0; i < 50; i++) {
      const r = place(size, viewport, { windows: [] }, true);
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.y).toBeGreaterThanOrEqual(72);
      expect(r.x + r.w).toBeLessThanOrEqual(viewport.w);
      expect(r.y + r.h).toBeLessThanOrEqual(viewport.h);
    }
  });

  it('may overlap when pressing fast', () => {
    const everywhere = { x: 0, y: 0, w: viewport.w, h: viewport.h };
    const r = place(size, viewport, { windows: [everywhere], main: everywhere }, true, () => 0.5);
    expect(overlaps(r, everywhere)).toBe(true);
  });

  it('when space runs out, overlaps other windows before the main player', () => {
    const main = { x: 280, y: 150, w: 720, h: 405 };
    const everywhereElse = [{ x: 0, y: 0, w: viewport.w, h: viewport.h }];
    for (let i = 0; i < 30; i++) {
      expect(overlaps(place(size, viewport, { windows: everywhereElse, main }, false), main)).toBe(
        false,
      );
    }
  });

  it('never covers the button, even when piling on', () => {
    const button = { x: 590, y: 600, w: 100, h: 100 };
    for (let i = 0; i < 40; i++) {
      const r = place(size, viewport, { windows: [], keepClear: [button] }, true);
      expect(overlaps(r, button, 0)).toBe(false);
    }
  });

  it('keeps fewer, bigger windows on a phone', () => {
    expect(maxWindows(390)).toBe(3);
    expect(maxWindows(1280)).toBe(6);
    expect(windowSize(390).w).toBeGreaterThan(windowSize(1280).w * 0.6);
  });
});
