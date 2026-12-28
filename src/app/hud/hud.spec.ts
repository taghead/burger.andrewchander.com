import { TestBed } from '@angular/core/testing';
import { Hud } from './hud';
import { ENCOUNTERS } from './encounters';
import { MASCOT_LINES, achievementFor, medalFor, nextLine } from './lines';

describe('widgets around the screen', () => {
  beforeEach(() => {
    localStorage.removeItem('burger.hud');
    localStorage.removeItem('burger.count');
  });
  afterEach(() => vi.useRealTimers());

  it('gives Halo-style medals for quick presses', () => {
    expect(medalFor(1)).toBeNull();
    expect(medalFor(2)).toBe('Double Bite');
    expect(medalFor(4)).toBe('Overbite');
    expect(medalFor(99)).toBe('Bitimanjaro');
  });

  it('unlocks achievements at milestones', () => {
    expect(achievementFor(1)?.name).toBe('First Bite');
    expect(achievementFor(2)).toBeNull();
    expect(achievementFor(100)?.points).toBe(100);
  });

  it('never says the same line twice in a row', () => {
    for (const last of MASCOT_LINES) expect(nextLine(last, () => 0.5)).not.toBe(last);
  });

  it('shows toasts as you consume, and counts across visits', () => {
    vi.useFakeTimers();
    const hud = TestBed.inject(Hud);
    hud.consumed(1_000);
    expect(hud.toasts().map((t) => t.kind)).toEqual(['achievement']);
    hud.consumed(2_000);
    expect(hud.toasts().some((t) => t.kind === 'medal' && t.title === 'Double Bite')).toBe(true);
    hud.consumed(3_000);
    expect(
      hud
        .toasts()
        .filter((t) => t.kind === 'medal')
        .map((t) => t.title),
    ).toEqual(['Triple Bite']);
    hud.consumed(9_000); // too slow: the streak starts again; 4th burger: a skill goes up
    expect(hud.toasts().some((t) => t.kind === 'skill' && /increased to/.test(t.title))).toBe(true);
    expect(localStorage.getItem('burger.count')).toBe('4');
    vi.advanceTimersByTime(4000);
    expect(hud.toasts()).toEqual([]);
  });

  it('can be switched off, and stays quiet then', () => {
    const hud = TestBed.inject(Hud);
    hud.toggle();
    expect(localStorage.getItem('burger.hud')).toBe('off');
    hud.consumed();
    hud.say();
    expect(hud.toasts()).toEqual([]);
    expect(hud.line()).toBeNull();
  });
});

describe('mascot meetings', () => {
  beforeEach(() => localStorage.removeItem('burger.hud'));
  afterEach(() => vi.useRealTimers());

  it('has well-formed scripts', () => {
    const ids = new Set<string>();
    for (const e of ENCOUNTERS) {
      expect(ids.has(e.id), e.id).toBe(false);
      ids.add(e.id);
      expect(e.cast[0]).not.toBe(e.cast[1]);
      expect(e.lines.length).toBeGreaterThanOrEqual(3);
      expect(e.refs.length).toBeGreaterThan(0);
      if (e.kind === 'fight') expect(e.result, e.id).toBeTruthy();
      // both of them get a word in
      expect(new Set(e.lines.map(([who]) => who)).size, e.id).toBe(2);
    }
  });

  it('walks on, talks line by line, fights, and walks off', () => {
    vi.useFakeTimers();
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const hud = TestBed.inject(Hud);
    hud.meet('goblins-vs-slab');
    expect(hud.meeting()?.phase).toBe('in');
    vi.advanceTimersByTime(1200);
    expect(hud.meeting()).toMatchObject({ phase: 'talk', line: 0 });
    vi.advanceTimersByTime(2400 * 3);
    expect(hud.meeting()?.phase).toBe('clash');
    vi.advanceTimersByTime(1200);
    expect(hud.meeting()?.phase).toBe('result');
    vi.advanceTimersByTime(1800);
    expect(hud.meeting()?.phase).toBe('out');
    vi.advanceTimersByTime(1200);
    expect(hud.meeting()).toBeNull();
    expect(info.mock.calls.some((c) => String(c[0]).includes('Goblin Slayer'))).toBe(true);
    info.mockRestore();
  });

  it('never overlaps two meetings', () => {
    vi.useFakeTimers();
    const hud = TestBed.inject(Hud);
    hud.meet('class-trial');
    hud.meet('robot-vs-spartan');
    expect(hud.meeting()?.encounter.id).toBe('class-trial');
  });
});
