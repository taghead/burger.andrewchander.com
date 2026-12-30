import { TestBed } from '@angular/core/testing';
import { Game } from './game';
import { LEVELS } from './levels';
import { PACK_COST, newQuest, questReward, questText } from './quests';

describe('quests and packs', () => {
  beforeEach(() => vi.spyOn(console, 'info').mockImplementation(() => undefined));
  afterEach(() => vi.restoreAllMocks());

  it('makes quests sized to the stage, never two of a kind', () => {
    const q = newQuest(1, 400, ['presses', 'combo'], () => 0);
    expect(q.kind).not.toBe('presses');
    expect(q.kind).not.toBe('combo');
    expect(questText(newQuest(2, 1, [], () => 0))).toMatch(/Press \d/);
    expect(newQuest(3, 5, [], () => 0.25).kind).not.toBe('bosses'); // no bosses before stage 20
    expect(questReward(q, 400)).toBeGreaterThan(questReward(q, 10));
  });

  function play(extra: object = {}) {
    localStorage.setItem(
      'burger.game.v1',
      JSON.stringify({ v: 2, stage: 'play', xp: 0, ...extra }),
    );
    const g = TestBed.inject(Game);
    TestBed.tick();
    return g;
  }

  it('keeps three quests going and pays out when one is done', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const g = play({
      quests: [{ id: 1, kind: 'presses', goal: 3, progress: 0 }],
      questSeq: 1,
    });
    expect(g.quests().length).toBe(3);
    const bucks = g.bucks();
    let t = 1000;
    for (let k = 0; k < 3; k++) g.press((t += 5000));
    expect(g.quests().some((q) => q.id === 1)).toBe(false);
    expect(g.quests().length).toBe(3);
    expect(g.bucks()).toBeGreaterThan(bucks + 60 + 1000);
    expect(g.confetti()).toBeGreaterThan(0);
  });

  it('sells card packs: three cards', () => {
    vi.useFakeTimers();
    const g = play({ bucks: PACK_COST, xp: LEVELS[200]!.unlockAt });
    expect(g.buyPack()).toBe(true);
    vi.advanceTimersByTime(3000);
    const total = Object.values(g.cards()).reduce((n, c) => n + c.count, 0);
    expect(total).toBe(3);
    expect(g.buyPack()).toBe(false); // can't afford another
    vi.useRealTimers();
  });

  it('topples the burger tower when a big combo breaks, and remembers the tallest', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const g = play();
    let t = 10_000;
    for (let k = 0; k < 15; k++) g.press((t += 100));
    g.press(t + 5000);
    expect(g.toppled()?.height).toBe(15);
    expect(g.towerBest()).toBe(15);
  });

  it('moves old saves onto the 20× economy', () => {
    localStorage.setItem(
      'burger.game.v1',
      JSON.stringify({ stage: 'play', xp: 60, bucks: 7, best: 3 }),
    );
    const g = TestBed.inject(Game);
    expect(g.xp()).toBe(600);
    expect(g.level().id).toBe('drive'); // the same stage as before
    expect(g.bucks()).toBe(70);
    expect(g.best()).toBe(60);
  });
});
