import { TestBed } from '@angular/core/testing';
import { Game } from './game';
import { LEVELS, levelFor, progress } from './levels';

describe('burger game levels', () => {
  beforeEach(() => localStorage.removeItem('burger.game.v1'));

  it('unlocks levels in order as lifetime points grow', () => {
    expect(levelFor(0).id).toBe('grill');
    expect(levelFor(199).id).toBe('grill');
    expect(levelFor(200).id).toBe('drive');
    expect(levelFor(1e9).id).toBe('cockpit');
    const thresholds = LEVELS.map((l) => l.unlockAt);
    expect([...thresholds].sort((a, b) => a - b)).toEqual(thresholds);
    for (const l of LEVELS) expect(l.ref.work && l.videos && l.press && l.pov).toBeTruthy();
  });

  it('shows progress towards the next level', () => {
    expect(progress(100)).toEqual({ next: LEVELS[1], fraction: 0.5 });
    expect(progress(1e9)).toBeNull();
  });

  it('levels up while playing, moves to the new scene, and lets you go back', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const g = TestBed.inject(Game);
    g.toggle();
    g.toggle();
    expect(g.scene()?.id).toBe('grill');
    let t = 0;
    while (g.xp() < 200) g.press((t += 5000));
    expect(g.level().id).toBe('drive');
    expect(g.scene()?.id).toBe('drive');
    expect(g.levelUp()?.n).toBe(2);
    expect(g.goTo('cockpit')).toBe(false); // locked
    expect(g.goTo('grill')).toBe(true);
    expect(g.scene()?.id).toBe('grill');
    info.mockRestore();
  });

  it('has no scene when the game is off', () => {
    const g = TestBed.inject(Game);
    g.toggle();
    expect(g.scene()).toBeNull();
  });
});
