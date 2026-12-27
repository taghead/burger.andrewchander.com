import { Component, computed, inject, linkedSignal } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { MatButtonModule } from '@angular/material/button';
import { Clip, PlaylistService, UploadClip, YouTubeClip } from '../clips';
import { embedUrl, nextIndex } from '../videos';
import { ArchivedPlayer } from './archived-player';

type Playing = (YouTubeClip & { embed: SafeResourceUrl }) | UploadClip;

@Component({
  selector: 'app-body',
  imports: [MatButtonModule, ArchivedPlayer],
  templateUrl: './body.html',
  styleUrl: './body.sass',
})
export class Body {
  private readonly sanitizer = inject(DomSanitizer);
  private readonly playlist = inject(PlaylistService);

  protected readonly clips = this.playlist.clips;
  protected readonly total = computed(() => this.clips().length);
  /** Re-picks a random clip whenever the playlist itself changes (e.g. the server's list arrives). */
  protected readonly index = linkedSignal<readonly Clip[], number>({
    source: this.clips,
    computation: (list) => nextIndex(list.length, -1),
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
    if (clip.kind === 'upload') return [clip];
    return [
      { ...clip, embed: this.sanitizer.bypassSecurityTrustResourceUrl(embedUrl(clip.youtubeId)) },
    ];
  });

  protected consumeAnother(): void {
    this.index.update((current) => nextIndex(this.total(), current));
  }
}
