import {
  FLOOR_VOLUME,
  MAX_SAMPLES,
  REMIX_RAMP,
  REMIX_START,
  SampleBank,
  bpm,
  intensity,
  newBar,
  rms,
  videoVolume,
} from './remix';

describe('remix', () => {
  it('starts after a while and ramps up', () => {
    expect(intensity(0)).toBe(0);
    expect(intensity(REMIX_START)).toBe(0);
    expect(intensity(REMIX_START + REMIX_RAMP / 2)).toBe(0.5);
    expect(intensity(1e6)).toBe(1);
  });

  it('turns the videos down, but not to silence', () => {
    expect(videoVolume(0)).toBe(1);
    expect(videoVolume(1)).toBeCloseTo(FLOOR_VOLUME);
    expect(videoVolume(0.5)).toBeGreaterThan(videoVolume(0.9));
  });

  it('speeds up with the combo, within limits', () => {
    expect(bpm(0)).toBe(96);
    expect(bpm(10)).toBe(116);
    expect(bpm(999)).toBe(160);
  });

  it('keeps a bounded bank: the oldest samples drop past the cap', () => {
    const bank = new SampleBank<number>();
    for (let i = 0; i < MAX_SAMPLES + 5; i++) bank.add(i);
    expect(bank.size).toBe(MAX_SAMPLES);
    const seen = new Set(Array.from({ length: 200 }, (_, k) => bank.pick(() => (k % 100) / 100)));
    expect(Math.min(...([...seen] as number[]))).toBe(5); // 0..4 were dropped
  });

  it('can tell silence from sound', () => {
    expect(rms(new Float32Array(1024))).toBe(0);
    const loud = new Float32Array(1024).map((_, i) => Math.sin(i / 5) * 0.5);
    expect(rms(loud)).toBeGreaterThan(0.3);
  });

  it('chops more as the remix grows, and evolves each bar', () => {
    const quiet = newBar(0);
    const full = newBar(1);
    expect(quiet.chops.length).toBe(3);
    expect(full.chops.length).toBe(8);
    expect(full.chops.every((c) => c.step >= 0 && c.step < 16 && c.rate > 0)).toBe(true);
    expect(quiet.hats.filter(Boolean).length).toBeGreaterThanOrEqual(8);
  });
});
