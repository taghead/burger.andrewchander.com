import rawVideos from './videos.json';
import { EMBED_ORIGIN, VIDEOS, VIDEO_ID_PATTERN, embedUrl, nextIndex } from './videos';

describe('video list', () => {
  it('has only valid, unique YouTube ids', () => {
    expect(VIDEOS.length).toBe(rawVideos.length);
    for (const v of VIDEOS) {
      expect(v.id).toMatch(VIDEO_ID_PATTERN);
      expect(v.title.length).toBeGreaterThan(0);
    }
  });
});

describe('embedUrl', () => {
  it('always points at the privacy-enhanced YouTube origin', () => {
    const url = new URL(embedUrl('toZW65rksYY'));
    expect(url.origin).toBe(EMBED_ORIGIN);
    expect(url.pathname).toBe('/embed/toZW65rksYY');
    // plays once and stops: no loop
    expect(url.searchParams.get('loop')).toBeNull();
    expect(url.searchParams.get('playlist')).toBeNull();
    // the remix can turn embeds down
    expect(url.searchParams.get('enablejsapi')).toBe('1');
  });

  it('refuses anything that is not a video id', () => {
    expect(() => embedUrl('../../evil')).toThrow();
    expect(() => embedUrl('abc?x=1&y=2')).toThrow();
  });
});

describe('nextIndex', () => {
  it('never repeats the current clip', () => {
    for (let current = 0; current < 5; current++) {
      for (const r of [0, 0.2, 0.5, 0.99]) {
        const next = nextIndex(5, current, () => r);
        expect(next).not.toBe(current);
        expect(next).toBeGreaterThanOrEqual(0);
        expect(next).toBeLessThan(5);
      }
    }
  });

  it('can pick every clip, including the last one, on first load', () => {
    const seen = new Set<number>();
    for (const r of [0, 0.25, 0.5, 0.75, 0.999]) seen.add(nextIndex(4, -1, () => r));
    expect([...seen].sort()).toEqual([0, 1, 2, 3]);
  });

  it('stays in range even if random() returns 1', () => {
    expect(nextIndex(4, -1, () => 1)).toBe(3);
    expect(nextIndex(4, 0, () => 1)).toBe(3);
    expect(nextIndex(4, 3, () => 1)).toBe(2);
  });

  it('handles tiny lists', () => {
    expect(nextIndex(1, 0)).toBe(0);
    expect(nextIndex(0, -1)).toBe(0);
  });
});
