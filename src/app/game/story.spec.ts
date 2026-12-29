import { TestBed } from '@angular/core/testing';
import { Game } from './game';
import { CHAPTERS, SPEAKERS, chapterForLevel } from './story';

describe('the story', () => {
  beforeEach(() => localStorage.removeItem('burger.game.v1'));
  afterEach(() => vi.useRealTimers());

  it('is well-formed: known speakers, rising acts, chapters on stages 2–5, 33, 111, 333, 666, 999 and 1000', () => {
    let act = 0;
    for (const c of CHAPTERS) {
      expect(c.act).toBeGreaterThanOrEqual(act);
      act = c.act;
      const trial = c.trial ? [...c.trial.statements, c.trial.miss, ...c.trial.win] : [];
      if (c.trial) {
        expect(c.trial.bullets).toContain(c.trial.answer);
        expect(c.trial.statements.some((st) => st.weak && st.text.includes(st.weak))).toBe(true);
      }
      for (const l of [...c.lines, ...trial, ...(c.choices ?? []).flatMap((x) => x.reply)]) {
        expect(l.who in SPEAKERS, `${c.id}: ${l.who}`).toBe(true);
        expect(l.text.length).toBeGreaterThan(0);
      }
    }
    expect([2, 3, 4, 5].map((n) => chapterForLevel(n)?.n)).toEqual([1, 2, 3, 4]);
    expect([33, 111, 333, 666, 999, 1000].map((n) => chapterForLevel(n)?.n)).toEqual([
      6, 7, 8, 9, 10, 11,
    ]);
  });

  function playing(): Game {
    const g = TestBed.inject(Game);
    g.toggle();
    g.toggle();
    return g;
  }

  it('opens a chapter after a level-up, and the art follows the story', () => {
    vi.useFakeTimers();
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const g = playing();
    let t = 0;
    while (g.level().n < 2) g.press((t += 5000));
    expect(g.chapter()).toBeNull(); // after the level-up banner
    vi.advanceTimersByTime(4000);
    expect(g.chapter()?.id).toBe('overtime');
    expect(g.act()).toBe(0);
    g.finishChapter();
    expect(g.act()).toBe(1);
    expect(g.icon()).toBe('🍔');
    info.mockRestore();
  });

  it('turns the burger into meat from act 2, and "Wake up" turns it back', () => {
    localStorage.setItem(
      'burger.game.v1',
      JSON.stringify({
        stage: 'play',
        xp: 99999,
        chapters: ['overtime', 'three-am', 'the-gate'],
        horror: 'on',
      }),
    );
    const g = TestBed.inject(Game);
    expect(g.act()).toBe(3);
    expect(g.icon()).toBe('🥩');
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
    g.wakeUp();
    expect(g.act()).toBe(1);
    expect(g.icon()).toBe('🍔');
  });

  it('kept light: the dark chapters never come', () => {
    vi.useFakeTimers();
    localStorage.setItem(
      'burger.game.v1',
      JSON.stringify({
        stage: 'play',
        xp: 279,
        chapters: ['overtime', 'three-am'],
        horror: 'off',
      }),
    );
    const g = TestBed.inject(Game);
    let t = 0;
    while (g.level().n < 4) g.press((t += 5000));
    vi.advanceTimersByTime(5000);
    expect(g.chapter()).toBeNull();
  });

  it('never loses a chapter when stages fly by, and the ritual only shows when chosen', () => {
    vi.useFakeTimers();
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
    localStorage.setItem(
      'burger.game.v1',
      JSON.stringify({ stage: 'play', xp: 0, chapters: [], horror: 'on' }),
    );
    const g = TestBed.inject(Game);
    let t = 0;
    while (g.level().n < 3) g.press((t += 5000));
    vi.advanceTimersByTime(4000);
    expect(g.chapter()?.id).toBe('overtime');
    g.finishChapter();
    vi.advanceTimersByTime(700);
    expect(g.chapter()?.id).toBe('three-am');
    expect(g.ritual()).toBe(0);
    g.finishChapter();
    while (g.level().n < 111) g.press((t += 5000));
    expect(g.ritual()).toBe(2);
    g.setHorror('off');
    expect(g.ritual()).toBe(0);
  });
});
