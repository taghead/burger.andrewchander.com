import { TestBed } from '@angular/core/testing';
import { UiFade, fadeAt } from './ui-fade';

describe('UiFade', () => {
  afterEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('ui-no-footer', 'ui-no-nav', 'ui-no-heading');
  });

  it('fades between two stages', () => {
    expect(fadeAt(10, 24, 33)).toBe(1);
    expect(fadeAt(24, 24, 33)).toBe(1);
    expect(fadeAt(30, 24, 33)).toBeCloseTo(0.333, 2);
    expect(fadeAt(33, 24, 33)).toBe(0);
    expect(fadeAt(500, 24, 33)).toBe(0);
  });

  function at(xp: number, stage: string) {
    localStorage.setItem('burger.game.v1', JSON.stringify({ stage, xp }));
    const ui = TestBed.inject(UiFade);
    TestBed.tick();
    return ui;
  }

  it('keeps everything while the game is off', () => {
    const ui = at(1e9, 'off');
    expect([ui.footer(), ui.nav(), ui.heading(), ui.settings()]).toEqual([1, 1, 1, false]);
    expect(document.documentElement.classList.contains('ui-no-footer')).toBe(false);
  });

  it('drops the footer, navbar and heading in threes, then turns the menu into Settings', () => {
    const ui = at(1e9, 'play');
    expect([ui.footer(), ui.nav(), ui.heading(), ui.settings()]).toEqual([0, 0, 0, true]);
    const root = document.documentElement;
    expect(root.classList.contains('ui-no-footer')).toBe(true);
    expect(root.classList.contains('ui-no-nav')).toBe(true);
    expect(root.classList.contains('ui-no-heading')).toBe(true);
    ui.creditsOpen.set(true);
    TestBed.tick();
    expect(root.classList.contains('ui-no-footer')).toBe(false);
  });
});
