import { TestBed } from '@angular/core/testing';
import { Game } from './game';
import {
  LEVELS,
  STAGE_COUNT,
  isMilestone,
  levelById,
  levelFor,
  progress,
  ritualTier,
  stageLength,
  zodiac,
} from './levels';
import { REFS } from './refs';

describe('burger game levels', () => {
  beforeEach(() => localStorage.removeItem('burger.game.v1'));

  it('unlocks levels in order as lifetime points grow', () => {
    expect(levelFor(0).id).toBe('grill');
    expect(levelFor(599).id).toBe('grill');
    expect(levelFor(600).id).toBe('drive');
    expect(levelFor(4500).id).toBe('cockpit');
    expect(levelFor(1e9).n).toBe(STAGE_COUNT);
    expect(LEVELS).toHaveLength(1000);
    const thresholds = LEVELS.map((l) => l.unlockAt);
    expect([...thresholds].sort((a, b) => a - b)).toEqual(thresholds);
    for (const l of LEVELS) expect(l.ref.work && l.videos && l.press && l.pov).toBeTruthy();
  });

  it('shows progress towards the next level', () => {
    expect(progress(300)).toEqual({ next: LEVELS[1], fraction: 0.5 });
    expect(progress(1e9)).toBeNull();
  });

  it('levels up while playing, moves to the new scene, and lets you go back', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const g = TestBed.inject(Game);
    g.toggle();
    g.toggle();
    expect(g.scene()?.id).toBe('grill');
    let t = 0;
    while (g.xp() < 600) g.press((t += 5000));
    expect(g.level().id).toBe('drive');
    expect(g.scene()?.id).toBe('drive');
    expect(g.levelUp()?.n).toBe(2);
    expect(g.goTo('cockpit')).toBe(false); // locked
    expect(g.goTo('grill')).toBe(true);
    expect(g.scene()?.id).toBe('grill');
    info.mockRestore();
  });

  it('has 1000 short stages, every one a new reference, in zodiac decans', () => {
    for (let n = 6; n < STAGE_COUNT; n++) {
      expect(stageLength(n)).toBeLessThanOrEqual(2200);
      const l = LEVELS[n - 1]!;
      expect(l.n).toBe(n);
      expect(levelById(l.id)).toBe(l);
      if (n > 6) expect(l.ref.work).not.toBe(LEVELS[n - 2]!.ref.work);
    }
    const works = new Set(LEVELS.map((l) => l.ref.work));
    expect(works.size).toBeGreaterThan(400);
    expect(REFS.length).toBeGreaterThan(400);
    expect(zodiac(1).label).toBe('♈ Aries · decan I');
    expect(zodiac(3).label).toBe('♈ Aries · decan III');
    expect(zodiac(4).sign.name).toBe('Taurus');
    expect(zodiac(36).sign.name).toBe('Pisces');
    expect(zodiac(37).sign.name).toBe('Aries');
    expect([1, 32, 33, 111, 333, 666, 999].map(ritualTier)).toEqual([0, 0, 1, 2, 3, 4, 5]);
    expect([33, 66, 111, 222, 666, 1000].every(isMilestone)).toBe(true);
    expect(isMilestone(34)).toBe(false);
    expect(LEVELS[999]!.name).toBe('The Machine');
  });

  it('has no scene when the game is off', () => {
    const g = TestBed.inject(Game);
    g.toggle();
    expect(g.scene()).toBeNull();
  });
});
