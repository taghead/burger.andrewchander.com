import { TestBed } from '@angular/core/testing';
import {
  CRIT_CHANCE,
  announcement,
  boxPrize,
  feverAt,
  makeChallenge,
  onBeat,
  rollRarity,
  stageEvent,
} from './events';
import { Game } from './game';
import { LEVELS } from './levels';

describe('stage events', () => {
  it('puts a boss on every 33rd stage and something on most others', () => {
    expect(stageEvent(5)).toBeNull();
    expect(stageEvent(33)).toBe('boss');
    expect(stageEvent(330)).toBe('boss');
    const kinds = new Set(Array.from({ length: 300 }, (_, k) => stageEvent(k + 300)));
    expect(kinds).toEqual(new Set(['boss', 'rush', 'rhythm', 'rain', 'double', 'mystery', null]));
    const busy = Array.from({ length: 300 }, (_, k) => stageEvent(k + 6)).filter(Boolean).length;
    expect(busy).toBeGreaterThan(200);
  });

  it('makes challenges with goals and timers', () => {
    const o = { bpm: 120, face: '🐉', name: 'Dragon Guardian' };
    const boss = makeChallenge('boss', 330, 1000, o);
    expect(boss.goal).toBeGreaterThan(60);
    expect(boss.endsAt).toBe(16000);
    const r = makeChallenge('rhythm', 40, 0, o);
    expect(r.beat).toBe(500);
    expect(onBeat(r, 1000)).toBe(true);
    expect(onBeat(r, 1250)).toBe(false);
  });

  it('rolls rarities (bosses never drop commons or rares)', () => {
    let seed = 3;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const plain = Array.from({ length: 2000 }, () => rollRarity(rnd));
    expect(plain.filter((r) => r === 'common').length).toBeGreaterThan(1000);
    expect(plain).toContain('legendary');
    const boss = Array.from({ length: 200 }, () => rollRarity(rnd, 2));
    expect(boss.every((r) => r === 'epic' || r === 'legendary')).toBe(true);
    expect(rollRarity(() => 0.99, 1)).toBe('rare');
  });

  it('has fever, the announcer and box prizes', () => {
    expect([49, 50, 100, 150, 250].map(feverAt)).toEqual([false, true, false, true, true]);
    expect(announcement(50)).toBe('FEVER!');
    expect(announcement(666)).toContain('NUMBER');
    expect(announcement(51)).toBeNull();
    expect(boxPrize(() => 0.95)).toBe('pickle');
    expect(CRIT_CHANCE).toBeLessThan(0.1);
  });
});

describe('Game with events', () => {
  beforeEach(() => vi.spyOn(console, 'info').mockImplementation(() => undefined));
  afterEach(() => vi.restoreAllMocks());

  it('beats a boss by spamming, pays out and drops an epic-or-better card', () => {
    localStorage.setItem(
      'burger.game.v1',
      JSON.stringify({ stage: 'play', xp: LEVELS[32]!.unlockAt }),
    );
    const g = TestBed.inject(Game);
    const now = Date.now();
    g.challenge.set(makeChallenge('boss', 33, now, { bpm: 120, face: '🐉', name: 'Test' }));
    const bucks = g.bucks();
    vi.spyOn(Math, 'random').mockReturnValue(0.5); // no crits, no golden burgers
    let t = now;
    for (let k = 0; k < 60 && !g.challenge()?.result; k++) g.press((t += 100));
    expect(g.challenge()?.result).toBe('won');
    expect(g.bucks()).toBeGreaterThan(bucks + 3000);
    const card = Object.values(g.cards())[0];
    expect(card && ['epic', 'legendary'].includes(card.rarity)).toBe(true);
  });

  it('crits multiply points and FEVER doubles them', () => {
    localStorage.setItem('burger.game.v1', JSON.stringify({ stage: 'play', xp: 0 }));
    const g = TestBed.inject(Game);
    vi.spyOn(Math, 'random').mockReturnValue(0.01); // a crit (and a golden burger)
    const r = g.press(Date.now());
    expect(r.points).toBe(100);
    expect(g.crit()).toBeGreaterThan(0);
    g.feverUntil.set(Date.now() + 5000);
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    expect(g.press(Date.now() + 100).points).toBe(40);
  });

  it('a duplicate card pays Bun Bucks', () => {
    localStorage.setItem('burger.game.v1', JSON.stringify({ stage: 'play', xp: 1000 }));
    const g = TestBed.inject(Game);
    const level = LEVELS[10]!;
    const first = g.dropCard(level, 0, () => 0.5);
    expect(first.duplicate).toBe(false);
    const b = g.bucks();
    const again = g.dropCard(level, 0, () => 0.5);
    expect(again.duplicate).toBe(true);
    expect(g.bucks()).toBe(b + again.bucks);
    expect(g.cards()[level.ref.work]?.count).toBe(2);
  });
});
