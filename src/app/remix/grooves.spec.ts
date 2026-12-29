import { GENRE_NAMES, Genre } from '../game/art';
import { GROOVES, chordFor, degree, grooveBpm, hz, patternsFor, sampleRate } from './grooves';

describe('grooves', () => {
  it('has a well-formed groove for every genre', () => {
    for (const genre of Object.keys(GENRE_NAMES) as Genre[]) {
      const g = GROOVES[genre];
      for (const p of [g.kick, g.snare, g.hat, g.bass, g.chords]) expect(p).toHaveLength(16);
      expect(g.kick + g.snare + g.hat).toMatch(/^[xo.]+$/);
      expect(g.bass).toMatch(/^[0-7o.]+$/);
      expect(g.chords).toMatch(/^[xl.]+$/);
      expect(g.bpm[0]).toBeLessThanOrEqual(g.bpm[1]);
      expect(g.progression.length).toBeGreaterThan(0);
      for (const p of Object.values(g.alt ?? {})) expect(p).toHaveLength(16);
    }
  });

  it('has the newer genres with their signatures', () => {
    expect(GROOVES.edm.builds && GROOVES.edm.supersaw).toBe(true);
    expect(GROOVES.hardstyle.kit).toBe('hard');
    expect(GROOVES.hardstyle.bpm[0]).toBeGreaterThan(145);
    expect(GROOVES.gfunk.lead).toBe('whine');
    expect(GROOVES.gfunk.vocal).toBe('rap');
    expect(GROOVES.hiphopfunk.vocal).toBe('stutter');
    expect(GROOVES.monks.formant).toBe(true);
    expect(GROOVES.adventure.lead).toBe('fanfare');
    expect(GROOVES.twilight.lead).toBe('harp');
    expect(GROOVES.acidjazz.sevenths).toBe(true);
    // alt-metal lurches into half-time on every other pair of bars
    expect(patternsFor(GROOVES.altmetal, 0).kick).toBe('x'.repeat(16));
    expect(patternsFor(GROOVES.altmetal, 2).kick).not.toBe('x'.repeat(16));
    expect(patternsFor(GROOVES.house, 2)).toBe(GROOVES.house);
  });

  it('sounds like its genre on paper', () => {
    expect(GROOVES.eurobeat.bpm[0]).toBeGreaterThan(150);
    expect(GROOVES.eurobeat.bass).toBe('0o0o0o0o0o0o0o0o'); // octave-jumping bass
    expect(GROOVES.jazz.swing).toBeGreaterThan(0.2);
    expect(GROOVES.metal.kick).toBe('x'.repeat(16)); // double kick
    expect(GROOVES.chiptune.kit).toBe('chip');
    expect(GROOVES.horror.drone).toBe(true);
    expect(GROOVES.lofi.crackle).toBe(true);
  });

  it('works out tempo, notes, chords and sample pitches', () => {
    const g = GROOVES.house;
    expect(grooveBpm(g, 0)).toBe(120);
    expect(grooveBpm(g, 1000)).toBe(140);
    expect(degree(g, 7)).toBe(12);
    expect(hz(g, 0)).toBeCloseTo(55);
    expect(hz(g, 0, 1)).toBeCloseTo(110);
    expect(chordFor(g, 0)).toEqual([0, 2, 4]);
    expect(chordFor(GROOVES.jazz, 0)).toHaveLength(4);
    for (let k = 0; k < 16; k++) {
      const r = sampleRate(g, k, k);
      expect(r).toBeGreaterThanOrEqual(0.5);
      expect(r).toBeLessThanOrEqual(2);
    }
  });
});
