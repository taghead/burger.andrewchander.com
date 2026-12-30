import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  linkedSignal,
  effect,
  signal,
} from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Clip, PlaylistService, YouTubeClip } from '../clips';
import { ADS, AdBreaks, Ad, BREAK_SECONDS, pickAd } from '../commercials/ads';
import { Recent } from '../karma';
import { CommercialBreak } from '../commercials/commercial-break';
import { Effects } from '../effects/effects';
import { Sound } from '../effects/sound.service';
import { Hud } from '../hud/hud';
import { Game } from '../game/game';
import { Remix } from '../remix/remix';
import { VideoMix } from './video-mix';
import { Detective } from '../case/detective';
import { AD_REFS, logReference } from '../references';
import { ShuffleBag } from '../shuffle-bag';
import { embedUrl } from '../videos';
import { ArchivedPlayer, LocalClip } from './archived-player';
import { FAST_MS, OVERLAP_STREAK, PileUp, Rect, maxWindows, place, windowSize } from './pileup';

type Playing =
  (YouTubeClip & { embed: SafeResourceUrl; local: false }) | (LocalClip & { local: true });

/** A clip popped out into its own window by "pile-up", still playing. */
interface PileWindow {
  id: number;
  clip: Playing;
  rect: Rect;
  z: number;
  /** A slight tilt once they start piling on top of each other. */
  tilt: number;
}

@Component({
  selector: 'app-body',
  imports: [ArchivedPlayer, CommercialBreak],
  templateUrl: './body.html',
  styleUrl: './body.sass',
  host: {
    '(document:keydown)': 'onKeyDown($event)',
    '(document:keyup)': 'onKeyUp($event)',
    '(window:blur)': 'holdEnd()',
  },
})
export class Body {
  private readonly sanitizer = inject(DomSanitizer);
  private readonly playlist = inject(PlaylistService);
  private readonly effects = inject(Effects);
  private readonly sound = inject(Sound);
  private readonly hud = inject(Hud);
  protected readonly ads = inject(AdBreaks);
  protected readonly pileup = inject(PileUp);
  protected readonly game = inject(Game);
  private readonly remix = inject(Remix);
  /** Video volume, cutscene mute and mood-based speed for every player. */
  protected readonly mix = inject(VideoMix);
  private readonly detective = inject(Detective);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  /** Clips popped out by pile-up, oldest first. */
  protected readonly windows = signal<PileWindow[]>([]);
  private windowId = 0;
  private topZ = 1;
  private lastPress = 0;
  private streak = 0;

  /** The commercial break playing before the next clip, if any. */
  protected readonly ad = signal<Ad | null>(null);
  protected readonly remaining = signal(0);
  /** The last dozen ads, so the same ones don't keep coming round. */
  private readonly recentAds = new Recent('burger.recent.ads', 12);
  private tick: ReturnType<typeof setInterval> | null = null;

  protected readonly clips = this.playlist.clips;
  protected readonly total = computed(() => this.clips().length);
  /** Shuffle-bag order: every clip once before any repeats, remembered per browser. */
  private readonly bag = new ShuffleBag();
  /** Same key for a YouTube clip whether it came from the built-in list or the server. */
  private static key = (c: Clip) => (c.kind === 'youtube' ? `yt:${c.youtubeId}` : c.id);
  private pick(list: readonly Clip[]): number {
    const key = this.bag.next(list.map(Body.key));
    return Math.max(
      0,
      list.findIndex((c) => Body.key(c) === key),
    );
  }
  /**
   * Picks a clip whenever the playlist itself changes (e.g. the server's list
   * arrives), keeping the current clip if it's still in the new list.
   */
  protected readonly index = linkedSignal<readonly Clip[], number>({
    source: this.clips,
    computation: (list, previous) => {
      const was = previous?.source[previous.value];
      const kept = was ? list.findIndex((c) => Body.key(c) === Body.key(was)) : -1;
      return kept >= 0 ? kept : this.pick(list);
    },
  });

  /**
   * The current clip as a one-item list (empty if there are no clips), keyed by
   * id in the template so each clip gets brand-new player elements. Changing an
   * existing iframe's src would add a Back-history entry for every clip.
   *
   * embedUrl() only ever returns the fixed youtube-nocookie.com origin with a
   * validated 11-character ID, so bypassing Angular's URL sanitiser is safe.
   */
  protected readonly current = computed<Playing[]>(() => {
    const clip = this.clips()[this.index()];
    if (!clip) return [];
    // Uploads, and YouTube clips with a copy saved on this server, play locally.
    if (clip.src && clip.mime) return [{ ...(clip as LocalClip), local: true }];
    if (clip.kind === 'upload') return [];
    const embed = this.sanitizer.bypassSecurityTrustResourceUrl(embedUrl(clip.youtubeId));
    return [{ ...clip, local: false, embed }];
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stopTick());
    // The remix sings words from the clip that's playing.
    effect(() => {
      const p = this.current()[0];
      this.remix.setWords([p?.title, p?.source?.title, p?.source?.channel, p?.source?.notes]);
    });
    // Preview an ad: add ?ad=big-dill (or mega-stack, midnight…) to the address.
    const wanted = new URLSearchParams(location.search).get('ad');
    const preview = ADS.find((a) => a.id === wanted);
    if (preview) {
      this.ad.set(preview);
      this.remaining.set(BREAK_SECONDS);
    }
  }

  /** Holding Space presses Consume about 12 times a second. */
  protected readonly holding = signal(false);
  private holdTimer: ReturnType<typeof setInterval> | null = null;

  /** Space held anywhere that isn't typing, a player, a dialog or the story. */
  private canHold(e: KeyboardEvent): boolean {
    if (e.code !== 'Space' || e.ctrlKey || e.metaKey || e.altKey) return false;
    const t = e.target as HTMLElement | null;
    if (
      t?.closest(
        'input, textarea, select, [contenteditable], .retro, [role="dialog"], [role="alertdialog"]',
      )
    )
      return false;
    if (t?.closest('button') && !t.closest('button.consume')) return false;
    return !this.storyOpen();
  }

  private storyOpen(): boolean {
    return this.game.chapter() !== null || this.game.stage() === 'story' || this.detective.active();
  }

  protected onKeyDown(e: KeyboardEvent): void {
    if (!this.canHold(e)) return;
    e.preventDefault(); // no page scroll, no native button click
    if (this.holdTimer) return; // key repeat: already holding
    this.holding.set(true);
    this.consumeAnother();
    this.holdTimer = setInterval(() => {
      // a chapter or the story opened: let go (a fresh press reads the story)
      if (this.storyOpen()) return this.stopHold();
      this.consumeAnother();
    }, 85);
  }

  protected onKeyUp(e: KeyboardEvent): void {
    if (e.code === 'Space') this.stopHold();
  }

  /** The pointer already pressed: skip the click that follows it. */
  private pointerPressed = false;
  private pointerDelay: ReturnType<typeof setTimeout> | null = null;

  /** Press and hold the button (mouse, pen or finger): one press, then repeats after 0.3 s. */
  protected holdStart(e: PointerEvent): void {
    if (e.button !== 0) return;
    this.pointerPressed = true;
    this.consumeAnother();
    if (this.pointerDelay) clearTimeout(this.pointerDelay);
    this.pointerDelay = setTimeout(() => {
      this.pointerDelay = null;
      if (this.holdTimer || this.storyOpen()) return;
      this.holding.set(true);
      this.holdTimer = setInterval(() => {
        if (this.storyOpen()) return this.stopHold();
        this.consumeAnother();
      }, 85);
    }, 300);
  }

  protected holdEnd(): void {
    if (this.pointerDelay) clearTimeout(this.pointerDelay);
    this.pointerDelay = null;
    this.stopHold();
  }

  /** A click without a pointer press first (Enter on the focused button) still presses. */
  protected clickConsume(): void {
    if (this.pointerPressed) {
      this.pointerPressed = false;
      return;
    }
    this.consumeAnother();
  }

  protected stopHold(): void {
    if (this.holdTimer) clearInterval(this.holdTimer);
    this.holdTimer = null;
    this.holding.set(false);
  }

  protected consumeAnother(): void {
    // Pressed again during a break: no second ad, straight on to another clip.
    const inBreak = this.ad() !== null;
    this.hud.consumed();
    // The game scores every press; while spamming, the clip changes only now and then.
    const press = this.game.press();
    this.remix.pressed();
    if (!press.changeClip) return;
    const now = Date.now();
    this.streak = now - this.lastPress <= FAST_MS ? this.streak + 1 : 1;
    this.lastPress = now;
    // Pile-up: the clip that was playing keeps going in its own window.
    const playing = this.current()[0];
    if (this.pileup.enabled() && !inBreak && playing) this.popOut(playing);
    this.index.set(this.pick(this.clips()));
    const next = this.clips()[this.index()];
    if (this.ads.enabled() && press.allowAd && !inBreak) {
      this.startBreak(next);
    } else {
      this.endBreak();
      // Sometimes, a burger moment that fits the clip coming up.
      this.effects.maybe(next);
    }
  }

  /** A fake commercial (fitting the clip coming up) plays in the player's place. */
  private startBreak(next: Clip | undefined): void {
    const ad = pickAd(next, this.recentAds.list);
    this.recentAds.push(ad.id);
    this.ad.set(ad);
    this.remaining.set(BREAK_SECONDS);
    logReference('Commercial break', `${ad.brand}: ${ad.headline}`, AD_REFS[ad.id]);
    void this.sound.effect('chime');
    this.stopTick();
    this.tick = setInterval(() => {
      const left = this.remaining() - 1;
      if (left <= 0) this.endBreak(true);
      else this.remaining.set(left);
    }, 1000);
  }

  /** Back to the burger; a moment may go off as the clip starts. */
  protected endBreak(moment = false): void {
    if (!this.ad()) return;
    this.stopTick();
    this.ad.set(null);
    this.remaining.set(0);
    if (moment) this.effects.maybe(this.clips()[this.index()]);
  }

  protected skip(): void {
    this.endBreak(true);
  }

  /** Pops a clip out into a new window, in free space (or anywhere, when pressing fast). */
  private popOut(clip: Playing): void {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const size = windowSize(vw);
    const main = this.host.nativeElement
      .querySelector('.player, app-archived-player, app-commercial-break')
      ?.getBoundingClientRect();
    const piling = this.streak >= OVERLAP_STREAK;
    // Never over the button, the score panel or the mascot.
    const keepClear = [
      ...this.host.nativeElement.querySelectorAll('button.consume, button.close-all'),
      ...document.querySelectorAll('app-game-layer .panel, app-hud .buddy'),
    ].map((b) => {
      const r = b.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height };
    });
    const rect = place(
      size,
      { w: vw, h: vh },
      {
        windows: this.windows().map((w) => w.rect),
        main: main ? { x: main.x, y: main.y, w: main.width, h: main.height } : null,
        keepClear,
      },
      piling,
    );
    const tilt = piling ? Math.round((Math.random() * 2 - 1) * 6) : 0;
    const win: PileWindow = { id: this.windowId++, clip, rect, z: ++this.topZ, tilt };
    this.windows.update((list) => [...list, win].slice(-maxWindows(vw)));
  }

  protected raise(id: number): void {
    const z = ++this.topZ;
    this.windows.update((list) => list.map((w) => (w.id === id ? { ...w, z } : w)));
  }

  protected close(id: number): void {
    this.windows.update((list) => list.filter((w) => w.id !== id));
  }

  protected closeAll(): void {
    this.windows.set([]);
  }

  private stopTick(): void {
    if (this.tick) clearInterval(this.tick);
    this.tick = null;
  }
}
