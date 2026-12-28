import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Ad } from './ads';

/**
 * A fake burger commercial shown in the player's place between clips, like an old
 * TV ad break: a made-up brand, a drawing, a jingle-worthy line, the small print,
 * and a countdown until "your burger resumes". Skippable at any time.
 */
@Component({
  selector: 'app-commercial-break',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './commercial-break.html',
  styleUrl: './commercial-break.sass',
})
export class CommercialBreak {
  readonly ad = input.required<Ad>();
  /** Seconds left; 0 hides the countdown. */
  readonly remaining = input(0);
  readonly upNext = input<string | null>(null);
  readonly skip = output<void>();

  /** Patty layers for the stack drawing, bottom-up, each 12 units tall. */
  protected readonly layers = computed(() =>
    Array.from({ length: Math.max(1, Math.min(8, this.ad().patties)) }, (_, i) => i),
  );
  /** The stack grows upwards, so the top bun sits above the last patty. */
  protected readonly topY = computed(() => 112 - this.layers().length * 12);
  /** Sesame seeds on the top bun (more for the seed census). */
  protected readonly seeds = computed(() => {
    const n = this.ad().id === 'sesame' ? 22 : 7;
    return Array.from({ length: n }, (_, i) => ({
      x: 74 + ((i * 37) % 52),
      y: 6 + ((i * 13) % 12),
      r: (i * 29) % 180,
    }));
  });
  /** What falls from the sky in the rain-like ads. */
  protected readonly dropKind = computed(() => {
    const a = this.ad();
    if (a.art === 'petals') return a.id === 'thousand-year-tree' ? 'leaf' : 'petal';
    if (a.id === 'ketchup-cannon') return 'sauce';
    if (a.id === 'nano-seasoning') return 'nano';
    if (a.id === 'hero-of-buns') return 'gem';
    return 'cheese';
  });
  /** The lines in the little window drawing. */
  protected readonly windowText = computed(() =>
    this.ad().id === 'class-trial'
      ? ['[ EVIDENCE ]', 'Truth fry #1', 'Burger, one bite missing']
      : ['[ QUEST ]', 'Eat 1 burger', 'Reward: +10 STR'],
  );
  /** A honeycomb of warning hexagons. */
  protected readonly hexes = Array.from({ length: 24 }, (_, i) => {
    const col = i % 6;
    const row = Math.floor(i / 6);
    const x = 14 + col * 34 + (row % 2) * 17;
    const y = 16 + row * 30;
    return `M${x} ${y - 16} l14 8 v16 l-14 8 l-14 -8 v-16 z`;
  });
  protected readonly drops = Array.from({ length: 9 }, (_, i) => ({
    x: 30 + i * 18,
    delay: `${(i * 0.17) % 1}s`,
  }));
}
