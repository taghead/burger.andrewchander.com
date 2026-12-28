import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Mascot } from '../hud/mascot';
import { Game } from './game';
import { SKINS, STORY, UPGRADES, fmt, multiplier } from './rules';
import { LEVELS, progress } from './levels';

/**
 * The burger game on screen: the score panel, the shop, golden burgers, news
 * toasts and the story that plays after the first three presses.
 */
@Component({
  selector: 'app-game-layer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Mascot],
  templateUrl: './game-layer.html',
  styleUrl: './game-layer.sass',
  host: { '(document:keydown.escape)': 'escape()' },
})
export class GameLayer {
  protected readonly game = inject(Game);
  protected readonly upgrades = UPGRADES;
  protected readonly skinList = SKINS;
  protected readonly story = STORY;
  protected readonly fmt = fmt;
  protected readonly multiplier = multiplier;
  protected readonly levels = LEVELS;
  protected readonly progress = progress;

  protected readonly shopOpen = signal(false);
  protected readonly confirmReset = signal(false);
  protected readonly page = signal(0);
  private readonly shopPanel = viewChild<ElementRef<HTMLElement>>('shopEl');
  private readonly storyPanel = viewChild<ElementRef<HTMLElement>>('storyEl');
  private storyTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    // The story moves on by itself every few seconds (or on a click).
    effect(() => {
      if (this.game.stage() !== 'story') return;
      const page = this.page();
      if (this.storyTimer) clearTimeout(this.storyTimer);
      this.storyTimer = setTimeout(() => this.next(), page === STORY.length - 1 ? 6000 : 4200);
      queueMicrotask(() => this.storyPanel()?.nativeElement.focus());
    });
    effect(() => {
      if (this.shopOpen()) queueMicrotask(() => this.shopPanel()?.nativeElement.focus());
    });
  }

  protected next(): void {
    if (this.page() < STORY.length - 1) this.page.update((p) => p + 1);
    else this.skipStory();
  }

  protected skipStory(): void {
    if (this.storyTimer) clearTimeout(this.storyTimer);
    this.page.set(0);
    this.game.finishStory();
  }

  protected escape(): void {
    if (this.game.stage() === 'story') this.skipStory();
    else if (this.shopOpen()) this.shopOpen.set(false);
  }

  protected reset(): void {
    if (!this.confirmReset()) return this.confirmReset.set(true);
    this.game.reset();
    this.confirmReset.set(false);
    this.shopOpen.set(false);
  }
}
