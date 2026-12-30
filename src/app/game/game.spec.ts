import { TestBed } from '@angular/core/testing';
import { CLIP_COOLDOWN_MS, Game } from './game';
import { UPGRADES, comboWindow, goldenChance, multiplier, pointsFor, upgradeCost } from './rules';

describe('burger game rules', () => {
  afterEach(() => vi.restoreAllMocks());

  it('multiplies with the combo, up to ×6', () => {
    expect(multiplier(1)).toBe(1);
    expect(multiplier(6)).toBe(1.5);
    expect(multiplier(11)).toBe(2);
    expect(multiplier(999)).toBe(6);
    expect(pointsFor(11, 1, false)).toBe(80); // 20× points
    expect(pointsFor(11, 1, true)).toBe(240);
  });

  it('prices upgrades up as they level', () => {
    const spatula = UPGRADES[0]!;
    expect(upgradeCost(spatula, 0)).toBe(250);
    expect(upgradeCost(spatula, 1)).toBe(400);
    expect(comboWindow(2)).toBeGreaterThan(comboWindow(0));
    expect(goldenChance(99)).toBe(0.08);
  });
});

describe('burger game', () => {
  beforeEach(() => localStorage.removeItem('burger.game.v1'));
  const game = () => TestBed.inject(Game);

  it('onboards: press once, then three times, then the story, then play', () => {
    const g = game();
    expect(g.stage()).toBe('intro1');
    expect(g.press(1000).changeClip).toBe(true);
    expect(g.stage()).toBe('intro3');
    g.press(2000);
    g.press(3000);
    expect(g.introCount()).toBe(2);
    g.press(4000);
    expect(g.stage()).toBe('story');
    expect(g.press(5000).changeClip).toBe(false);
    g.finishStory();
    expect(g.stage()).toBe('play');
    expect(JSON.parse(localStorage.getItem('burger.game.v1')!).stage).toBe('play');
  });

  it('scores presses, builds combos, and keeps the best run', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5); // no critical hits
    const g = game();
    g.toggle(); // off
    g.toggle(); // on again: straight to play
    let t = 10_000;
    for (let i = 0; i < 12; i++) g.press((t += 200));
    expect(g.combo()).toBe(12);
    const run = g.score();
    expect(run).toBeGreaterThan(12); // the combo multiplied some presses
    g.press(t + 5000); // too slow: the combo drops and the run counts
    expect(g.best()).toBe(run);
    expect(g.combo()).toBe(1);
    expect(g.bucks()).toBe(run + 20);
  });

  it('changes the clip only now and then while spamming, and no ads', () => {
    const g = game();
    g.toggle();
    g.toggle();
    const first = g.press(100_000);
    expect(first.changeClip).toBe(true);
    expect(g.press(100_100).changeClip).toBe(false);
    const later = g.press(100_000 + CLIP_COOLDOWN_MS + 10);
    expect(later.changeClip).toBe(true);
    expect(later.allowAd).toBe(false); // spamming
  });

  it('sells upgrades and skins, only when affordable', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5); // no critical hits
    const g = game();
    g.toggle();
    g.toggle();
    expect(g.buyUpgrade('spatula')).toBe(false);
    for (let i = 0; i < 30; i++) g.press(200_000 + i * 5000); // 30 slow presses: 600 bucks
    expect(g.buyUpgrade('spatula')).toBe(true);
    expect(g.levels().spatula).toBe(1);
    expect(g.bucks()).toBe(350);
    expect(g.useSkin('gold')).toBe(false);
    expect(g.useSkin('classic')).toBe(true);
  });

  it('golden burgers give power-ups', () => {
    const g = game();
    g.toggle();
    g.toggle();
    g.spawnGolden();
    expect(g.golden()).not.toBeNull();
    expect(g.catchGolden(1000, () => 0)).toBe('frenzy');
    expect(g.golden()).toBeNull();
    expect(g.powered('frenzy', 5000)).toBe(true);
    expect(g.powered('frenzy', 20000)).toBe(false);
    expect(g.catchGolden(1000, () => 0.99)).toBe('jackpot');
    expect(g.bucks()).toBe(1000);
  });

  it('can be switched off: presses just change clips', () => {
    const g = game();
    g.toggle();
    expect(g.stage()).toBe('off');
    expect(g.press(1)).toEqual({ changeClip: true, allowAd: true, points: 0 });
  });
});
