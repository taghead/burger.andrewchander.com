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
  /** The videos' volume (the remix turns it down). */
  private videoBus: GainNode | null = null;
  /** A pre-fade tap the remix samples from (~0.7 s of audio at a time). */
  private tap: AnalyserNode | null = null;
  private tapData: Float32Array<ArrayBuffer> | null = null;
  private busLevel = 1;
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
      this.build(this.ctx);
      const node = this.ctx.createMediaElementSource(media);
      // video -> volume -> visualiser analyser -> speakers, plus a silent pre-fade tap
      node.connect(this.videoBus!);
      node.connect(this.tap!);
      this.connected.add(media);
      this.current = media;
    } catch {
      /* no Web Audio here: the visualiser just keeps its idle motion */
    }
  }

  /** Builds the graph once: bus -> analyser -> speakers, and the tap (kept silent). */
  private build(ctx: AudioContext): void {
    if (this.analyser) return;
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.8;
    this.analyser.connect(ctx.destination);
    this.data = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
    this.videoBus = ctx.createGain();
    this.videoBus.gain.value = this.busLevel;
    this.videoBus.connect(this.analyser);
    this.tap = ctx.createAnalyser();
    this.tap.fftSize = 32768;
    this.tapData = new Float32Array(new ArrayBuffer(this.tap.fftSize * 4));
    const silent = ctx.createGain();
    silent.gain.value = 0;
    this.tap.connect(silent).connect(ctx.destination);
  }

  /** The shared audio context, started if the browser allows it (after a click). */
  async context(): Promise<AudioContext | null> {
    try {
      const AudioCtx: typeof AudioContext | undefined =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx ??= new AudioCtx();
      if (this.ctx.state !== 'running') await this.ctx.resume().catch(() => undefined);
      if (this.ctx.state !== 'running') return null;
      this.build(this.ctx);
      return this.ctx;
    } catch {
      return null;
    }
  }

  /** The volume of videos played from this server (0..1), faded smoothly. */
  setVideoVolume(level: number): void {
    this.busLevel = Math.max(0, Math.min(1, level));
    if (this.ctx && this.videoBus)
      this.videoBus.gain.setTargetAtTime(this.busLevel, this.ctx.currentTime, 0.4);
  }

  /** The last ~0.7 s of local video audio (before the fade), or null if none is playing. */
  capture(): Float32Array<ArrayBuffer> | null {
    const m = this.current;
    if (!this.tap || !this.tapData || !m || m.paused || !m.isConnected) return null;
    this.tap.getFloatTimeDomainData(this.tapData);
    const out = this.tapData.slice();
    // The element's own volume is turned down (VideoMix): undo that for the sample.
    if (m.volume > 0.02 && m.volume < 1) for (let k = 0; k < out.length; k++) out[k]! /= m.volume;
    return out;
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
