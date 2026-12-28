import { Component, DestroyRef, computed, inject, linkedSignal, signal } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Clip, PlaylistService, YouTubeClip } from '../clips';
import { ADS, AdBreaks, Ad, BREAK_SECONDS, pickAd } from '../commercials/ads';
import { CommercialBreak } from '../commercials/commercial-break';
import { Effects } from '../effects/effects';
import { Sound } from '../effects/sound.service';
import { Hud } from '../hud/hud';
import { AD_REFS, logReference } from '../references';
import { ShuffleBag } from '../shuffle-bag';
import { embedUrl } from '../videos';
import { ArchivedPlayer, LocalClip } from './archived-player';

type Playing =
  (YouTubeClip & { embed: SafeResourceUrl; local: false }) | (LocalClip & { local: true });

@Component({
  selector: 'app-body',
  imports: [ArchivedPlayer, CommercialBreak],
  templateUrl: './body.html',
  styleUrl: './body.sass',
})
export class Body {
  private readonly sanitizer = inject(DomSanitizer);
  private readonly playlist = inject(PlaylistService);
  private readonly effects = inject(Effects);
  private readonly sound = inject(Sound);
  private readonly hud = inject(Hud);
  protected readonly ads = inject(AdBreaks);

  /** The commercial break playing before the next clip, if any. */
  protected readonly ad = signal<Ad | null>(null);
  protected readonly remaining = signal(0);
  private lastAd: string | null = null;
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
    // Preview an ad: add ?ad=big-dill (or mega-stack, midnight…) to the address.
    const wanted = new URLSearchParams(location.search).get('ad');
    const preview = ADS.find((a) => a.id === wanted);
    if (preview) {
      this.ad.set(preview);
      this.remaining.set(BREAK_SECONDS);
    }
  }

  protected consumeAnother(): void {
    // Pressed again during a break: no second ad, straight on to another clip.
    const inBreak = this.ad() !== null;
    this.hud.consumed();
    this.index.set(this.pick(this.clips()));
    const next = this.clips()[this.index()];
    if (this.ads.enabled() && !inBreak) {
      this.startBreak(next);
    } else {
      this.endBreak();
      // Sometimes, a burger moment that fits the clip coming up.
      this.effects.maybe(next);
    }
  }

  /** A fake commercial (fitting the clip coming up) plays in the player's place. */
  private startBreak(next: Clip | undefined): void {
    const ad = pickAd(next, this.lastAd);
    this.lastAd = ad.id;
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

  private stopTick(): void {
    if (this.tick) clearInterval(this.tick);
    this.tick = null;
  }
}
