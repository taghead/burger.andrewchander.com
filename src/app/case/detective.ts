import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { Game } from '../game/game';
import { LEVELS } from '../game/levels';
import { Chapter, Line } from '../game/story';
import { logReference } from '../references';
import {
  CaseSave,
  ENDING,
  FRESH_CASE,
  KEYS,
  LABYRINTH,
  MAX_STAMINA,
  Spot,
  Step,
  advance,
  canEnter,
  examine,
  stumble,
} from './case';

const KEY = 'burger.case.v1';
const REF = {
  work: 'Master Detective Archives: RAIN CODE',
  note: 'investigate with a partner, then the Mystery Labyrinth',
};

/**
 * The detective game that follows the button game: opens by itself after the last
 * chapter (stage 1000), and from the shop's Story list after that. Saves its progress.
 * Dialogue, duels and the ending play through the visual-novel reader.
 */
@Injectable({ providedIn: 'root' })
export class Detective {
  private readonly game = inject(Game);
  readonly active = signal(false);
  readonly save = signal<CaseSave>(Detective.load());
  /** Open to play: the button game's finale has been seen (or ?case=1 to preview). */
  readonly unlocked = computed(
    () =>
      this.preview ||
      this.game.chaptersSeen().includes('consume-another') ||
      this.game.level().n >= LEVELS.length,
  );
  /** A key just found (for its card). */
  readonly found = signal<string | null>(null);
  readonly message = signal<string | null>(null);
  private readonly preview =
    new URLSearchParams(globalThis.location?.search ?? '').get('case') === '1';
  /** What to do when the reader closes the current case chapter. */
  private after: (() => void) | null = null;

  constructor() {
    // The finale ends the button game: straight into the case.
    let seenFinale = this.game.chaptersSeen().includes('consume-another');
    effect(() => {
      const now = this.game.chaptersSeen().includes('consume-another');
      if (now && !seenFinale) untracked(() => setTimeout(() => this.open(), 1500));
      seenFinale = now;
    });
    // A case chapter closed: carry on.
    effect(() => {
      if (this.game.chapter() === null && this.after) {
        const then = this.after;
        this.after = null;
        untracked(then);
      }
    });
    if (this.preview) queueMicrotask(() => this.open());
  }

  private static load(): CaseSave {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<CaseSave> | null;
      return raw ? { ...FRESH_CASE, ...raw } : { ...FRESH_CASE };
    } catch {
      return { ...FRESH_CASE };
    }
  }

  private set(s: CaseSave): void {
    this.save.set(s);
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch {
      /* storage blocked: progress lasts until reload */
    }
  }

  open(): void {
    if (this.active()) return;
    this.active.set(true);
    logReference('The detective game', 'The Case of the Endless Shift', REF);
    if (!this.save().seen.length && this.save().phase === 'investigate')
      this.say('case-intro', 'The Case of the Endless Shift', 'night-road', [
        {
          who: 'narrator',
          text: 'The thousandth stage is done. The button is still warm. The rain has not stopped.',
        },
        {
          who: 'ketch',
          text: 'Welcome to Nightshift Ward, detective. Somebody has been pressing that button all along.',
        },
        {
          who: 'ketch',
          text: 'Walk the street. Look at everything that glows, and talk to everyone. Collect the keys to the truth.',
        },
        {
          who: 'ketch',
          text: 'With enough keys, I can open the Mystery Labyrinth. That’s where lies go to hide.',
        },
      ]);
  }

  close(): void {
    this.active.set(false);
  }

  /** Show lines through the reader, then run `then`. */
  private say(
    id: string,
    title: string,
    bg: Chapter['bg'],
    lines: readonly Line[],
    then?: () => void,
    extra: Partial<Chapter> = {},
  ): void {
    this.after = then ?? (() => undefined);
    this.game.chapter.set({
      id,
      n: 0,
      title,
      act: 1,
      unlockLevel: 0,
      bg,
      lines,
      ...extra,
    } as Chapter);
  }

  /** Look at a spot, or talk to someone there. */
  interact(spot: Spot): void {
    const had = this.save().keys.length;
    this.say(`case-${spot.id}`, spot.name, spot.person ? 'night-road' : 'desk', spot.lines, () => {
      const next = examine(this.save(), spot);
      this.set(next);
      if (next.keys.length > had && spot.gives) {
        this.found.set(spot.gives);
        setTimeout(() => this.found.update((k) => (k === spot.gives ? null : k)), 2800);
        logReference(`Clue key: ${KEYS[spot.gives]!.name}`, KEYS[spot.gives]!.text, REF);
      }
    });
  }

  readonly ready = computed(() => canEnter(this.save()));

  enterLabyrinth(): void {
    if (!this.ready()) return;
    this.say(
      'case-enter',
      'The Mystery Labyrinth',
      'labyrinth',
      [
        { who: 'ketch', text: 'That’s enough keys. Hold on to me, detective.' },
        {
          who: 'narrator',
          text: 'The rain turns red. The street folds up like wet paper, and becomes a corridor of doors.',
        },
        {
          who: 'ketch',
          text: 'Every door is a lie. Break them with the truth. And don’t get lost: you can only stumble so many times.',
        },
      ],
      () => this.set({ ...this.save(), phase: 'labyrinth', step: 0, stamina: MAX_STAMINA }),
    );
  }

  readonly step = computed<Step | null>(() =>
    this.save().phase === 'labyrinth' ? (LABYRINTH[this.save().step] ?? null) : null,
  );

  /** Open the next door: a duel through the reader (riddles and the deduction are panels). */
  duel(): void {
    const st = this.step();
    if (!st || st.kind !== 'duel') return;
    const names = this.save().keys.map((k) => KEYS[k]!.name);
    this.say(
      st.id,
      'Reasoning Duel',
      'trial',
      [{ who: 'ketch', text: 'Here it comes. Find the lie, and strike it with the right key.' }],
      () => this.pass(),
      {
        noSkip: true,
        trial: {
          statements: st.statements,
          bullets: names,
          answer: KEYS[st.answer]!.name,
          miss: { who: st.who, text: 'Ha! That key doesn’t fit. Try again, detective.' },
          win: st.win,
        },
      },
    );
  }

  /** A riddle or deduction answered: right moves on, wrong costs stamina. */
  answer(right: boolean, winText?: string): boolean {
    if (right) {
      this.message.set(winText ?? null);
      this.pass();
      return true;
    }
    const r = stumble(this.save());
    this.set(r.save);
    this.message.set(
      r.collapsed
        ? 'You collapse in the corridor… Ketch drags you back to your feet. (Stamina restored.)'
        : 'Wrong. The corridor tilts under you. (−1 stamina)',
    );
    return false;
  }

  private pass(): void {
    const next = advance(this.save());
    this.set(next);
    if (next.phase === 'solved') this.ending();
  }

  private ending(): void {
    this.say('case-ending', 'Case Closed', 'labyrinth', ENDING, () => {
      this.game.confetti.update((n) => n + 1);
      const level = LEVELS.find((l) => l.ref.work === REF.work);
      if (level) this.game.dropCard(level, 2);
      this.message.set('🕵️ Case closed. The button game keeps going whenever you want it.');
    });
  }

  /** Start the case again (from the shop). */
  reset(): void {
    this.set({ ...FRESH_CASE });
  }
}
