import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { Game } from './game';
import { SIGNS } from './levels';

/**
 * The level's POV scene behind the page: a backdrop and props that react to every
 * press (a patty flips, the wheel turns, a key goes down, the sword swings, the
 * cockpit fires). It also tags <html> with the scene, so the videos can dress up
 * as thought clouds, road signs, windows and so on (see styles/scenes.sass).
 * Decoration only: hidden from screen readers, never in the way of clicks.
 */
@Component({
  selector: 'app-scene',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './scene.html',
  styleUrl: './scene.sass',
})
export class Scene {
  protected readonly game = inject(Game);
  protected readonly tick = this.game.pressTick;
  /** Which patty flips / which way the wheel turns / which key goes down. */
  protected readonly patty = computed(() => this.tick() % 5);
  protected readonly turnLeft = computed(() => this.tick() % 2 === 0);
  protected readonly key = computed(() => (this.tick() * 7) % 36);
  protected readonly keys = Array.from({ length: 36 }, (_, i) => i);
  protected readonly patties = [0, 1, 2, 3, 4];
  protected readonly hooks = [0, 1, 2, 3, 4, 5, 6, 7];
  protected readonly three = [0, 1, 2];
  protected readonly six = [0, 1, 2, 3, 4, 5];
  protected readonly nine = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  protected readonly glyphs = SIGNS;
  protected sin(i: number): number {
    return Math.sin((i * Math.PI) / 6);
  }
  protected cos(i: number): number {
    return Math.cos((i * Math.PI) / 6);
  }
  protected readonly sync = computed(() => Math.min(99.9, 40 + this.tick() * 0.7).toFixed(1));

  constructor() {
    effect(() => {
      const id = this.game.scene()?.base;
      const act = this.game.act();
      const root = document.documentElement;
      if (id) root.dataset['scene'] = id;
      else delete root.dataset['scene'];
      if (act >= 2) root.dataset['act'] = String(act);
      else delete root.dataset['act'];
    });
  }
}
