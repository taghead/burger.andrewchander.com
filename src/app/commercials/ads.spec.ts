import { TestBed } from '@angular/core/testing';
import { Clip } from '../clips';
import { ADS, AdBreaks, pickAd } from './ads';

const clip = (title: string, notes = ''): Clip => ({
  id: 'x',
  kind: 'youtube',
  youtubeId: 'aaaaaaaaaaa',
  title,
  source: notes
    ? { platform: 'youtube', url: null, title: null, channel: null, published: null, notes }
    : null,
});

describe('commercial breaks', () => {
  afterEach(() => localStorage.removeItem('burger.ads'));

  it('has made-up brands with all their parts', () => {
    expect(new Set(ADS.map((a) => a.id)).size).toBe(ADS.length);
    for (const a of ADS) {
      expect(a.brand && a.headline && a.tagline && a.fine && a.price).toBeTruthy();
      expect(a.colors.every((c) => /^#[0-9a-f]{6}$/i.test(c))).toBe(true);
    }
  });

  it('keeps every ad readable (WCAG AA contrast)', () => {
    const lum = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => {
        const c = parseInt(hex.slice(i, i + 2), 16) / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      }) as [number, number, number];
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (a: string, b: string) => {
      const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m) as [number, number];
      return (x + 0.05) / (y + 0.05);
    };
    for (const { id, colors } of ADS) {
      const [bg, accent, text] = colors;
      expect(ratio(text, bg), `${id}: text on background`).toBeGreaterThanOrEqual(4.5);
      expect(ratio('#111111', accent), `${id}: dark text on accent`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('usually picks an ad that fits the clip coming up', () => {
    expect(pickAd(clip('Cheese burger melt'), null, () => 0).id).toBe('cheese-rain');
    expect(pickAd(clip('plain', 'filmed at night'), null, () => 0).id).toBe('midnight');
    expect(pickAd(clip('Krabby Patty'), null, () => 0).id).toBe('big-dill');
  });

  it('never shows the same ad twice in a row', () => {
    for (let i = 0; i < 50; i++) {
      const r = () => (i * 0.137) % 1;
      expect(pickAd(clip('Cheese burger'), 'cheese-rain', r).id).not.toBe('cheese-rain');
      expect(pickAd(null, ADS[0]!.id, r).id).not.toBe(ADS[0]!.id);
    }
  });

  it('is on by default, and remembers being switched off', () => {
    const a = TestBed.inject(AdBreaks);
    expect(a.enabled()).toBe(true);
    a.toggle();
    expect(a.enabled()).toBe(false);
    expect(localStorage.getItem('burger.ads')).toBe('off');
  });
});
