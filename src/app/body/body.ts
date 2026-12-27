import { Component, computed, inject, signal } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { MatButtonModule } from '@angular/material/button';
import { BurgerVideo, VIDEO_LIST, embedUrl, nextIndex } from '../videos';

interface Clip extends BurgerVideo {
  src: SafeResourceUrl;
}

@Component({
  selector: 'app-body',
  imports: [MatButtonModule],
  templateUrl: './body.html',
  styleUrl: './body.sass',
})
export class Body {
  private readonly sanitizer = inject(DomSanitizer);
  private readonly videos = inject(VIDEO_LIST);

  protected readonly total = this.videos.length;
  protected readonly index = signal(nextIndex(this.total, -1));

  /**
   * The current clip as a one-item list (empty if there are no clips), keyed by
   * id in the template so each clip gets a brand-new iframe. Changing an
   * existing iframe's src would add a Back-history entry for every clip.
   *
   * embedUrl() only ever returns the fixed youtube-nocookie.com origin with a
   * validated 11-character ID, so bypassing Angular's URL sanitiser is safe.
   */
  protected readonly current = computed<Clip[]>(() => {
    const video = this.videos[this.index()];
    if (!video) return [];
    return [{ ...video, src: this.sanitizer.bypassSecurityTrustResourceUrl(embedUrl(video.id)) }];
  });

  protected consumeAnother(): void {
    this.index.update((current) => nextIndex(this.total, current));
  }
}
