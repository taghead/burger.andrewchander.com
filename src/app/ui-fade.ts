import { DOCUMENT } from '@angular/common';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { Game } from './game/game';

/** Fully visible until `from`, gone at `to` (stages), linear between. */
export function fadeAt(n: number, from: number, to: number): number {
  return +Math.min(1, Math.max(0, (to - n) / (to - from))).toFixed(3);
}

/**
 * As the stages climb, the site's chrome falls away (in threes): the footer by stage 33,
 * the navbar's title and bar by 66 (the menu button stays, top left), the heading by 99,
 * and at 111 the menu button turns into Settings. Only while the game is on. The footer's
 * credits stay one menu item away.
 */
@Injectable({ providedIn: 'root' })
export class UiFade {
  private readonly game = inject(Game);
  private readonly n = computed(() => (this.game.playing() ? this.game.level().n : 0));
  readonly footer = computed(() => fadeAt(this.n(), 24, 33));
  readonly nav = computed(() => fadeAt(this.n(), 54, 66));
  readonly heading = computed(() => fadeAt(this.n(), 87, 99));
  /** The menu button has become Settings. */
  readonly settings = computed(() => this.n() >= 111);
  /** The footer brought back from the menu. */
  readonly creditsOpen = signal(false);

  constructor() {
    const root = inject(DOCUMENT).documentElement;
    effect(() => {
      const show = this.creditsOpen();
      const set = (name: string, v: number, hidden: boolean) => {
        root.style.setProperty(`--ui-${name}`, String(v));
        root.classList.toggle(`ui-no-${name}`, hidden);
      };
      set('footer', show ? 1 : this.footer(), !show && this.footer() === 0);
      set('nav', this.nav(), this.nav() === 0);
      set('heading', this.heading(), this.heading() === 0);
    });
  }
}
