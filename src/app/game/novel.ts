import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Mascot } from '../hud/mascot';
import { Game } from './game';
import { Choice, Line, SPEAKERS, Trial } from './story';

/**
 * The visual novel: the story's chapters, line by line (typed out), with choices.
 * Click, Enter or Space moves on; Skip or Esc ends the chapter. Before the first
 * dark chapter it asks first (a content note): Continue, or keep it light.
 */
@Component({
  selector: 'app-novel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Mascot],
  templateUrl: './novel.html',
  styleUrl: './novel.sass',
  host: {
    '(document:keydown.escape)': 'skip()',
    '(document:pointerdown)': 'onPress()',
  },
})
export class Novel {
  protected readonly game = inject(Game);
  protected readonly speakers = SPEAKERS;

  /** The lines being read: the chapter's, then a chosen reply. */
  protected readonly lines = signal<readonly Line[]>([]);
  protected readonly index = signal(0);
  protected readonly typed = signal(0);
  protected readonly choosing = signal(false);
  protected readonly replied = signal(false);
  /** A class trial's nonstop debate is on (pick the truth bullet). */
  protected readonly debating = signal(false);
  protected readonly trialDone = signal(false);
  /** The host's retort after a wrong shot. */
  protected readonly missed = signal<Line | null>(null);
  /** Choices and buttons can be used (after a short pause, so spam clicks can't pick them). */
  protected readonly armed = signal(true);
  /** Input is ignored until then (ms), so the clicks of a combo don't skip the story. */
  private readyAt = 0;
  /** The last two pointer presses anywhere on the page (to spot rapid-fire clicking). */
  private lastPress = 0;
  private prevPress = 0;
  private armTimer: ReturnType<typeof setTimeout> | undefined;
  /** The content note, before the story turns dark. */
  protected readonly asking = computed(() => {
    const c = this.game.chapter();
    return !!c && c.act >= 3 && this.game.horror() === 'ask';
  });
  protected readonly line = computed(() => this.lines()[this.index()]);
  protected readonly shown = computed(() => (this.line()?.text ?? '').slice(0, this.typed()));
  protected readonly done = computed(() => this.typed() >= (this.line()?.text.length ?? 0));

  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
  private timer: ReturnType<typeof setInterval> | null = null;
  private readonly still =
    typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor() {
    effect(() => {
      const c = this.game.chapter();
      // Only a new chapter restarts the reader (not the lines it sets).
      untracked(() => this.open(c));
    });
  }

  private open(c: ReturnType<Game['chapter']>): void {
    if (!c) return this.stopTyping();
    this.hold(1000);
    this.lines.set(c.lines);
    this.replied.set(false);
    this.choosing.set(false);
    this.debating.set(false);
    this.trialDone.set(false);
    this.missed.set(null);
    this.start(0);
    queueMicrotask(() => this.panel()?.nativeElement.focus());
  }

  private start(i: number): void {
    this.index.set(i);
    this.stopTyping();
    const full = this.lines()[i]?.text.length ?? 0;
    if (this.still) return this.typed.set(full);
    this.typed.set(0);
    this.timer = setInterval(() => {
      this.typed.update((n) => n + 2);
      if (this.typed() >= full) this.stopTyping();
    }, 30);
  }

  private stopTyping(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  /** Ignore input for a moment, and disarm the buttons until then. */
  private hold(ms: number): void {
    this.readyAt = performance.now() + ms;
    this.armed.set(false);
    clearTimeout(this.armTimer);
    this.armTimer = setTimeout(() => this.armed.set(true), ms);
  }

  /** Is this a deliberate input (not the tail of a spam-click burst or a held key)? */
  private deliberate(e?: Event): boolean {
    if (performance.now() < this.readyAt) return false;
    if (e instanceof KeyboardEvent) return !e.repeat;
    return this.lastPress - this.prevPress >= 350;
  }

  /** Records every press on the page, before anything else sees it. */
  protected onPress(): void {
    this.prevPress = this.lastPress;
    this.lastPress = performance.now();
  }

  /** Click, Enter or Space on the scene moves on (not when it came from a button). */
  protected advance(e: Event): void {
    if ((e.target as Element | null)?.closest('button, .note')) return;
    e.preventDefault();
    if (this.deliberate(e)) this.next();
  }

  protected shooter(bullet: string): () => void {
    return () => {
      const t = this.game.chapter()?.trial;
      if (t) this.shoot(t, bullet);
    };
  }
  protected chooser(c: Choice): () => void {
    return () => this.choose(c);
  }
  protected readonly onContinue = () => this.game.setHorror('on');
  protected readonly onLight = () => this.game.setHorror('off');

  /** A button press inside the story: only when armed and deliberate. */
  protected act(e: Event, then: () => void): void {
    if (this.armed() && this.deliberate(e)) then();
  }

  protected next(): void {
    if (this.asking() || this.choosing() || this.debating()) return;
    if (!this.done()) {
      this.stopTyping();
      this.typed.set(this.line()?.text.length ?? 0);
      return;
    }
    if (this.index() < this.lines().length - 1) return this.start(this.index() + 1);
    const trial = this.game.chapter()?.trial;
    if (trial && !this.trialDone()) {
      this.hold(700);
      return this.debating.set(true);
    }
    const choices = this.game.chapter()?.choices;
    if (choices && !this.replied()) {
      this.hold(700);
      this.choosing.set(true);
    } else this.game.finishChapter();
  }

  protected choose(c: Choice): void {
    this.choosing.set(false);
    this.replied.set(true);
    this.lines.set(c.reply);
    this.start(0);
    queueMicrotask(() => this.panel()?.nativeElement.focus());
  }

  /** The statement split around its weak point, for highlighting. */
  protected parts(text: string, weak?: string): [string, string, string] {
    const i = weak ? text.indexOf(weak) : -1;
    if (!weak || i < 0) return [text, '', ''];
    return [text.slice(0, i), weak, text.slice(i + weak.length)];
  }

  /** Fire a truth bullet at the weak point. */
  protected shoot(trial: Trial, bullet: string): void {
    if (bullet !== trial.answer) return this.missed.set(trial.miss);
    this.missed.set(null);
    this.debating.set(false);
    this.trialDone.set(true);
    this.lines.set(trial.win);
    this.start(0);
    queueMicrotask(() => this.panel()?.nativeElement.focus());
  }

  protected skip(): void {
    const c = this.game.chapter();
    if (!c || this.asking()) return;
    if (c.noSkip && c.trial && !this.trialDone()) return;
    this.stopTyping();
    this.game.finishChapter();
  }
}
