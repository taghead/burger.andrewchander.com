import { Component, computed, inject, linkedSignal } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Clip, PlaylistService, YouTubeClip } from '../clips';
import { Effects } from '../effects/effects';
import { ShuffleBag } from '../shuffle-bag';
import { embedUrl } from '../videos';
import { ArchivedPlayer, LocalClip } from './archived-player';

type Playing =
  (YouTubeClip & { embed: SafeResourceUrl; local: false }) | (LocalClip & { local: true });

@Component({
  selector: 'app-body',
  imports: [ArchivedPlayer],
  templateUrl: './body.html',
  styleUrl: './body.sass',
})
export class Body {
  private readonly sanitizer = inject(DomSanitizer);
  private readonly playlist = inject(PlaylistService);
  private readonly effects = inject(Effects);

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

  protected consumeAnother(): void {
    this.index.set(this.pick(this.clips()));
    // Sometimes, a burger moment that fits the clip coming up.
    this.effects.maybe(this.clips()[this.index()]);
  }
}
