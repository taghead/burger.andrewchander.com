import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Mascot } from '../hud/mascot';
import { Game } from './game';
import { SKINS, STORY, UPGRADES, fmt, multiplier } from './rules';
import { LEVELS, isMilestone, progress, zodiac } from './levels';
import { CHAPTERS } from './story';
import { Remix } from '../remix/remix';
import { logReference } from '../references';
import { ART_NAMES, GENRE_NAMES } from './art';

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
  protected readonly remix = inject(Remix);
  protected readonly upgrades = UPGRADES;
  protected readonly skinList = SKINS;
  protected readonly story = STORY;
  protected readonly fmt = fmt;
  protected readonly multiplier = multiplier;
  /** Manga speed lines at ×3 and up. */
  protected readonly speed = computed(
    () => this.game.playing() && multiplier(this.game.combo()) >= 3,
  );
  /** An anime sweat drop on the crew when a big combo breaks. */
  protected readonly sweat = signal(false);
  protected hearts(n: number): string {
    return '♥'.repeat(n) + '♡'.repeat(5 - n);
  }
  private readonly nodded = new Set<string>();
  /** Each anime animation nod is logged once. */
  private nod(what: string, note: string): void {
    if (this.nodded.has(what)) return;
    this.nodded.add(what);
    logReference(`Anime nod: ${what}`, note, { work: 'anime and manga visual shorthand', note });
  }
  protected readonly zodiac = zodiac;
  protected readonly artNames = ART_NAMES;
  protected readonly genreNames = GENRE_NAMES;
  protected readonly nine = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  /** The hand-made five, the milestones reached and the next locked stage. */
  protected readonly landmarks = computed(() => {
    const top = this.game.level().n;
    const shown = LEVELS.filter((l) => l.n <= 5 || (l.n <= top && isMilestone(l.n)));
    const next = LEVELS[top];
    return next && next.n > 5 ? [...shown, next] : shown;
  });
  protected readonly chapters = CHAPTERS;
  protected readonly progress = progress;

  protected readonly shopOpen = signal(false);
  protected readonly confirmReset = signal(false);
  protected readonly page = signal(0);
  private readonly shopPanel = viewChild<ElementRef<HTMLElement>>('shopEl');
  private readonly storyPanel = viewChild<ElementRef<HTMLElement>>('storyEl');
  private storyTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    // Anime nods: a sweat drop when a big combo breaks; log each nod the first time.
    let lastCombo = 0;
    let sweatTimer: ReturnType<typeof setTimeout> | undefined;
    effect(() => {
      const c = this.game.combo();
      if (lastCombo >= 10 && c <= 1) {
        this.sweat.set(true);
        clearTimeout(sweatTimer);
        sweatTimer = setTimeout(() => this.sweat.set(false), 1600);
        this.nod('sweat drop', 'the big anime sweat drop: an awkward moment');
      }
      lastCombo = c;
    });
    effect(() => {
      if (this.speed()) this.nod('speed lines', 'manga speed lines and focus lines: going fast');
    });
    effect(() => {
      if (this.game.golden()) this.nod('ゴゴゴ', 'JoJo’s Bizarre Adventure: the menacing ゴゴゴ');
    });
    effect(() => {
      if (this.game.continued())
        this.nod('To Be Continued', 'JoJo’s Bizarre Adventure: the “To Be Continued” arrow');
    });
    effect(() => {
      if (this.game.levelUp()?.big)
        this.nod('eyecatch', 'the classic mid-episode TV anime eyecatch card');
    });
    effect(() => {
      if (this.game.friendMoment())
        this.nod('kira-kira', 'shoujo manga sparkles (kira-kira) for a heartfelt moment');
    });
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

  protected jump(e: Event): void {
    e.preventDefault();
    const input = (e.target as HTMLFormElement).querySelector('input');
    const n = Math.round(Number(input?.value));
    if (n >= 1 && n <= this.game.level().n) this.game.goTo(LEVELS[n - 1]!.id);
  }

  protected reset(): void {
    if (!this.confirmReset()) return this.confirmReset.set(true);
    this.game.reset();
    this.confirmReset.set(false);
    this.shopOpen.set(false);
  }
}
