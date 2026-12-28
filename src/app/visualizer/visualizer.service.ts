import { Injectable } from '@angular/core';

export interface AudioSample {
  /** 0..1 loudness of the low, middle and high frequencies. */
  bass: number;
  mid: number;
  treble: number;
}

/**
 * Feeds the background visualiser with the sound of videos played from this
 * server (YouTube embeds are cross-origin and can't be listened to).
 *
 * Safety: once a <video> is routed through Web Audio its sound only plays while
 * the AudioContext runs. So a video is connected only after the context has
 * actually started (browsers allow that after a click); otherwise it is left
 * alone and keeps playing normally. Each element is connected at most once.
 */
@Injectable({ providedIn: 'root' })
export class Visualizer {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private data: Uint8Array<ArrayBuffer> | null = null;
  private readonly connected = new WeakSet<HTMLMediaElement>();
  private current: HTMLMediaElement | null = null;

  async listenTo(media: HTMLMediaElement): Promise<void> {
    if (this.connected.has(media)) {
      this.current = media;
      return;
    }
    try {
      const AudioCtx: typeof AudioContext | undefined =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx ??= new AudioCtx();
      if (this.ctx.state !== 'running') await this.ctx.resume().catch(() => undefined);
      if (this.ctx.state !== 'running') return; // not allowed yet: leave the video untouched
      if (!this.analyser) {
        this.analyser = this.ctx.createAnalyser();
        this.analyser.fftSize = 256;
        this.analyser.smoothingTimeConstant = 0.8;
        this.analyser.connect(this.ctx.destination);
        this.data = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
      }
      const node = this.ctx.createMediaElementSource(media);
      node.connect(this.analyser);
      this.connected.add(media);
      this.current = media;
    } catch {
      /* no Web Audio here: the visualiser just keeps its idle motion */
    }
  }

  /** The current sound levels, or null when nothing local is playing. */
  sample(): AudioSample | null {
    const m = this.current;
    if (!this.analyser || !this.data || !m || m.paused || m.muted || !m.isConnected) return null;
    this.analyser.getByteFrequencyData(this.data);
    const d = this.data;
    const avg = (from: number, to: number) => {
      let sum = 0;
      for (let i = from; i < to; i++) sum += d[i] ?? 0;
      return sum / ((to - from) * 255);
    };
    const n = d.length;
    return {
      bass: avg(1, Math.max(2, n >> 4)),
      mid: avg(n >> 4, n >> 2),
      treble: avg(n >> 2, n >> 1),
    };
  }
}
