import { Component, ElementRef, computed, input, signal, viewChild } from '@angular/core';
import { PLATFORM_LABELS, UploadClip } from '../clips';

function clock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const s = Math.floor(seconds % 60)
    .toString()
    .padStart(2, '0');
  const m = Math.floor(seconds / 60) % 60;
  const h = Math.floor(seconds / 3600);
  return h ? `${h}:${m.toString().padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/**
 * Plays an uploaded (archived) clip. When the clip originally came from YouTube
 * it is shown in a YouTube-style player (layout and controls only, no YouTube
 * branding) with a clear "archived copy" note; other sources use the browser's
 * own controls. Keyboard: Space/K play-pause, F fullscreen, M mute, ←/→ seek 5 s.
 */
@Component({
  selector: 'app-archived-player',
  templateUrl: './archived-player.html',
  styleUrl: './archived-player.sass',
})
export class ArchivedPlayer {
  readonly clip = input.required<UploadClip>();

  private readonly video = viewChild<ElementRef<HTMLVideoElement>>('video');
  private readonly frame = viewChild<ElementRef<HTMLElement>>('frame');

  protected readonly playing = signal(false);
  protected readonly started = signal(false);
  protected readonly muted = signal(false);
  protected readonly time = signal(0);
  protected readonly duration = signal(0);

  protected readonly youtubeStyle = computed(() => this.clip().source?.platform === 'youtube');
  protected readonly source = computed(() => this.clip().source);
  protected readonly platformLabel = computed(() => {
    const p = this.source()?.platform;
    return p ? (PLATFORM_LABELS[p] ?? 'another site') : null;
  });
  protected readonly channelInitial = computed(
    () => (this.source()?.channel ?? this.clip().title).trim().charAt(0).toUpperCase() || '?',
  );
  protected readonly progress = computed(() =>
    this.duration() ? (this.time() / this.duration()) * 100 : 0,
  );
  protected readonly timeLabel = computed(
    () => `${clock(this.time())} / ${clock(this.duration())}`,
  );

  private el(): HTMLVideoElement | null {
    return this.video()?.nativeElement ?? null;
  }

  protected onMeta(): void {
    const v = this.el();
    if (!v) return;
    this.duration.set(v.duration);
    // Try to start straight away; browsers may refuse until the user clicks.
    v.play().catch(() => undefined);
  }

  protected sync(): void {
    const v = this.el();
    if (!v) return;
    this.playing.set(!v.paused && !v.ended);
    if (!v.paused) this.started.set(true);
    this.time.set(v.currentTime);
    this.muted.set(v.muted || v.volume === 0);
  }

  protected toggle(): void {
    const v = this.el();
    if (!v) return;
    if (v.paused || v.ended) v.play().catch(() => undefined);
    else v.pause();
  }

  protected toggleMute(): void {
    const v = this.el();
    if (v) v.muted = !v.muted;
  }

  protected seekTo(event: Event): void {
    const v = this.el();
    const value = Number((event.target as HTMLInputElement).value);
    if (v && Number.isFinite(value)) v.currentTime = value;
  }

  protected skip(seconds: number): void {
    const v = this.el();
    if (v) v.currentTime = Math.min(Math.max(0, v.currentTime + seconds), v.duration || 0);
  }

  protected toggleFullscreen(): void {
    const frame = this.frame()?.nativeElement;
    if (!frame) return;
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void frame.requestFullscreen?.().catch(() => undefined);
  }

  protected onKey(event: KeyboardEvent): void {
    if ((event.target as HTMLElement).tagName === 'INPUT' && event.key.startsWith('Arrow')) return;
    const actions: Record<string, () => void> = {
      ' ': () => this.toggle(),
      k: () => this.toggle(),
      f: () => this.toggleFullscreen(),
      m: () => this.toggleMute(),
      ArrowLeft: () => this.skip(-5),
      ArrowRight: () => this.skip(5),
    };
    const action = actions[event.key];
    if (action && !(event.target as HTMLElement).closest('button, a')) {
      event.preventDefault();
      action();
    }
  }
}
