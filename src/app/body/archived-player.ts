import { Component, ElementRef, computed, inject, input, signal, viewChild } from '@angular/core';
import { PLATFORM_LABELS, UploadClip, YouTubeClip } from '../clips';
import { Sound } from '../effects/sound.service';
import { Visualizer } from '../visualizer/visualizer.service';

/** Any clip that plays from this server: an upload, or a downloaded YouTube clip. */
export type LocalClip = UploadClip | (YouTubeClip & { src: string; mime: string });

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
 * Plays a clip from this server in a player styled after the mid-2000s YouTube
 * embed (layout only: no YouTube branding): black picture, glossy silver control
 * bar, red progress bar, big grey play button. Keyboard: Space/K play-pause,
 * F fullscreen, M mute, arrows seek 5 s. Its sound also drives the background
 * visualiser.
 */
@Component({
  selector: 'app-archived-player',
  templateUrl: './archived-player.html',
  styleUrl: './archived-player.sass',
})
export class ArchivedPlayer {
  readonly clip = input.required<LocalClip>();

  private readonly visualizer = inject(Visualizer);
  private readonly sound = inject(Sound);
  private readonly video = viewChild<ElementRef<HTMLVideoElement>>('video');
  private readonly frame = viewChild<ElementRef<HTMLElement>>('frame');

  protected readonly playing = signal(false);
  protected readonly muted = signal(false);
  protected readonly time = signal(0);
  protected readonly duration = signal(0);
  protected readonly buffered = signal(0);

  protected readonly source = computed(() => this.clip().source);
  /** A YouTube clip saved here, as opposed to an archived upload. */
  protected readonly savedCopy = computed(() => this.clip().kind === 'youtube');
  protected readonly originalUrl = computed(() => {
    const c = this.clip();
    return (
      this.source()?.url ??
      (c.kind === 'youtube' ? `https://www.youtube.com/watch?v=${c.youtubeId}` : null)
    );
  });
  protected readonly platformLabel = computed(() => {
    const p = this.savedCopy() ? 'youtube' : this.source()?.platform;
    return p ? (PLATFORM_LABELS[p] ?? 'another site') : null;
  });
  protected readonly progress = computed(() =>
    this.duration() ? (this.time() / this.duration()) * 100 : 0,
  );
  protected readonly loaded = computed(() =>
    this.duration() ? (this.buffered() / this.duration()) * 100 : 0,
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
    const playing = !v.paused && !v.ended;
    if (playing !== this.playing()) this.sound.duck(playing && !v.muted);
    this.playing.set(playing);
    this.time.set(v.currentTime);
    this.muted.set(v.muted || v.volume === 0);
    if (v.buffered.length) this.buffered.set(v.buffered.end(v.buffered.length - 1));
  }

  protected onPlay(): void {
    this.sync();
    const v = this.el();
    if (v) this.visualizer.listenTo(v);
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
    const target = event.target as HTMLElement;
    if (target.tagName === 'INPUT' && event.key.startsWith('Arrow')) return;
    const actions: Record<string, () => void> = {
      ' ': () => this.toggle(),
      k: () => this.toggle(),
      f: () => this.toggleFullscreen(),
      m: () => this.toggleMute(),
      ArrowLeft: () => this.skip(-5),
      ArrowRight: () => this.skip(5),
    };
    const action = actions[event.key];
    if (action && !target.closest('button, a')) {
      event.preventDefault();
      action();
    }
  }
}
