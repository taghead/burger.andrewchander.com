import { TestBed } from '@angular/core/testing';
import {
  DEDUCTION,
  FRESH_CASE,
  KEYS,
  KEYS_TO_ENTER,
  LABYRINTH,
  MAX_STAMINA,
  SPOTS,
  advance,
  canEnter,
  deductionRight,
  examine,
  nearby,
  stumble,
} from './case';
import { BOUNDS, doorZ, walk } from './world';
import { Detective } from './detective';
import { Game } from '../game/game';
import { CHAPTERS } from '../game/story';

describe('the detective game', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('has enough keys in the street to open the labyrinth, and every duel’s answer is findable', () => {
    const findable = new Set(SPOTS.map((s) => s.gives).filter(Boolean));
    expect(findable.size).toBeGreaterThanOrEqual(KEYS_TO_ENTER);
    for (const st of LABYRINTH) {
      if (st.kind === 'duel') {
        expect(findable.has(st.answer)).toBe(true);
        expect(KEYS[st.answer]).toBeTruthy();
        expect(st.statements.some((x) => x.weak && x.text.includes(x.weak))).toBe(true);
      }
      if (st.kind === 'riddle') expect(st.options).toContain(st.answer);
    }
    for (const s of SPOTS) {
      expect(s.at[0]).toBeGreaterThanOrEqual(BOUNDS.street.x[0] - 0.5);
      expect(s.at[0]).toBeLessThanOrEqual(BOUNDS.street.x[1] + 0.5);
    }
  });

  it('collects keys, opens the labyrinth, costs stamina for mistakes, and closes the case', () => {
    let s = { ...FRESH_CASE };
    for (const spot of SPOTS) s = examine(s, spot);
    expect(s.keys.length).toBeGreaterThanOrEqual(KEYS_TO_ENTER);
    expect(examine(s, SPOTS[0]!).keys).toEqual(s.keys); // no duplicates
    expect(canEnter(s)).toBe(true);
    s = { ...s, phase: 'labyrinth' };
    let r = stumble(s);
    expect(r.save.stamina).toBe(MAX_STAMINA - 1);
    r = stumble({ ...s, stamina: 1 });
    expect(r.collapsed).toBe(true);
    expect(r.save.stamina).toBe(MAX_STAMINA);
    s = LABYRINTH.reduce((acc) => advance(acc), s);
    expect(s.phase).toBe('solved');
    expect(deductionRight([0, 1, 2, 3])).toBe(true);
    expect(deductionRight([1, 0, 2, 3])).toBe(false);
    expect(DEDUCTION).toHaveLength(4);
  });

  it('walks inside the street, and can’t pass an unopened door', () => {
    const cam = { x: 0, z: 0, yaw: 0, pitch: 0 };
    const far = walk(cam, 100, 0, 'street', 0);
    expect(far.z).toBe(BOUNDS.street.z[0]);
    const wide = walk({ ...cam, yaw: Math.PI / 2 }, 100, 0, 'street', 0);
    expect(wide.x).toBe(BOUNDS.street.x[1]);
    const blocked = walk(cam, 100, 0, 'labyrinth', 2);
    expect(blocked.z).toBeCloseTo(doorZ(2) + 0.7);
    expect(nearby(SPOTS[0]!.at[0], SPOTS[0]!.at[1])[0]?.id).toBe(SPOTS[0]!.id);
    expect(nearby(0, 100)).toEqual([]);
  });

  it('opens after the button game’s finale, and saves its progress', () => {
    vi.useFakeTimers();
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
    localStorage.setItem(
      'burger.game.v1',
      JSON.stringify({ v: 2, stage: 'play', xp: 0, chapters: [] }),
    );
    const game = TestBed.inject(Game);
    const d = TestBed.inject(Detective);
    TestBed.tick();
    expect(d.unlocked()).toBe(false);
    game.chapter.set(CHAPTERS.find((c) => c.id === 'consume-another')!);
    game.finishChapter();
    TestBed.tick();
    vi.advanceTimersByTime(2000);
    expect(d.unlocked()).toBe(true);
    expect(d.active()).toBe(true);
    game.chapter.set(null);
    d.interact(SPOTS[0]!);
    game.finishChapter();
    TestBed.tick();
    expect(d.save().keys).toContain('button');
    expect(JSON.parse(localStorage.getItem('burger.case.v1')!).keys).toContain('button');
  });
});
