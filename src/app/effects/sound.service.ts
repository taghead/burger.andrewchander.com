import { Injectable, signal } from '@angular/core';

const KEY = 'burger.sound';

/**
 * All the site's sounds, synthesised with Web Audio (no audio files):
 * - a very quiet ambient bed with an occasional murmuring "alien voice";
 * - short effects (boom, whoosh, shing, bang, chime, a little beat) for the
 *   burger moments.
 * Browsers only allow sound after a click or key press, so nothing plays until
 * then. Switch it off (or on) from the side menu; the choice is remembered.
 */
@Injectable({ providedIn: 'root' })
export class Sound {
  readonly enabled = signal(this.load());
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambience: GainNode | null = null;
  private voiceTimer: ReturnType<typeof setTimeout> | null = null;
  private started = false;

  constructor() {
    if (typeof window === 'undefined') return;
    const start = () => {
      removeEventListener('pointerdown', start);
      removeEventListener('keydown', start);
      void this.start();
    };
    addEventListener('pointerdown', start);
    addEventListener('keydown', start);
  }

  private load(): boolean {
    try {
      return localStorage.getItem(KEY) !== 'off';
    } catch {
      return true;
    }
  }

  toggle(): void {
    const on = !this.enabled();
    this.enabled.set(on);
    try {
      localStorage.setItem(KEY, on ? 'on' : 'off');
    } catch {
      /* not remembered, fine */
    }
    if (on) void this.start();
    else this.stopAmbience();
  }

  /** Quieter while a clip with its own sound is playing. */
  duck(playing: boolean): void {
    if (!this.ctx || !this.ambience) return;
    this.ambience.gain.setTargetAtTime(playing ? 0.15 : 1, this.ctx.currentTime, 0.8);
  }

  private async context(): Promise<AudioContext | null> {
    if (!this.enabled()) return null;
    try {
      const Ctx: typeof AudioContext | undefined =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.ctx ??= new Ctx();
      if (this.ctx.state !== 'running') await this.ctx.resume().catch(() => undefined);
      if (this.ctx.state !== 'running') return null;
      if (!this.master) {
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.35;
        this.master.connect(this.ctx.destination);
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private async start(): Promise<void> {
    if (this.started || !this.enabled()) return;
    const ctx = await this.context();
    if (!ctx || !this.master) return;
    this.started = true;
    // Ambient bed: two detuned low drones with a slow wobble, barely audible.
    this.ambience = ctx.createGain();
    this.ambience.gain.value = 1;
    this.ambience.connect(this.master);
    const bed = ctx.createGain();
    bed.gain.value = 0.018;
    bed.connect(this.ambience);
    for (const [freq, detune] of [
      [55, -7],
      [82.4, 9],
    ] as const) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.detune.value = detune;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.07 + Math.random() * 0.05;
      const depth = ctx.createGain();
      depth.gain.value = 3;
      lfo.connect(depth).connect(osc.frequency);
      osc.connect(bed);
      osc.start();
      lfo.start();
    }
    this.scheduleVoice();
  }

  private stopAmbience(): void {
    if (this.voiceTimer) clearTimeout(this.voiceTimer);
    this.voiceTimer = null;
    this.ambience?.disconnect();
    this.ambience = null;
    this.started = false;
  }

  /** Every 10–25 s, a short murmur: a buzzy tone through moving vowel formants. */
  private scheduleVoice(): void {
    this.voiceTimer = setTimeout(
      () => {
        this.alienVoice(0.012);
        this.scheduleVoice();
      },
      10_000 + Math.random() * 15_000,
    );
  }

  private alienVoice(level: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.ambience || !this.enabled()) return;
    const now = ctx.currentTime;
    const len = 1.2 + Math.random() * 1.8;
    const src = ctx.createOscillator();
    src.type = 'sawtooth';
    const base = 90 + Math.random() * 80;
    src.frequency.setValueAtTime(base, now);
    // syllables: the pitch wanders like speech
    for (let t = 0.15; t < len; t += 0.18 + Math.random() * 0.2) {
      src.frequency.linearRampToValueAtTime(base * (0.7 + Math.random() * 0.8), now + t);
    }
    const out = ctx.createGain();
    out.gain.setValueAtTime(0, now);
    out.gain.linearRampToValueAtTime(level, now + 0.25);
    out.gain.setValueAtTime(level, now + len - 0.3);
    out.gain.linearRampToValueAtTime(0, now + len);
    const vowels: [number, number][] = [
      [730, 1090],
      [270, 2290],
      [300, 870],
      [530, 1840],
      [640, 1190],
    ];
    for (const k of [0, 1]) {
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.Q.value = 8;
      for (let t = 0; t < len; t += 0.25) {
        const v = vowels[Math.floor(Math.random() * vowels.length)] ?? [500, 1500];
        f.frequency.linearRampToValueAtTime(v[k] ?? 800, now + t);
      }
      src.connect(f).connect(out);
    }
    // a slow ring-mod shimmer makes it sound less human
    const ring = ctx.createGain();
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 30 + Math.random() * 25;
    lfo.connect(ring.gain);
    out.connect(ring).connect(this.ambience);
    src.start(now);
    lfo.start(now);
    src.stop(now + len + 0.1);
    lfo.stop(now + len + 0.1);
  }

  private noise(ctx: AudioContext, seconds: number): AudioBufferSourceNode {
    const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    return src;
  }

  private envelope(ctx: AudioContext, peak: number, attack: number, decay: number): GainNode {
    const g = ctx.createGain();
    const now = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(peak, now + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, now + attack + decay);
    g.connect(this.master!);
    return g;
  }

  /** Short effects for the burger moments. */
  async effect(
    name:
      | 'boom'
      | 'whoosh'
      | 'shing'
      | 'bang'
      | 'chime'
      | 'beat'
      | 'creep'
      | 'static'
      | 'alarm'
      | 'rewind'
      | 'cash'
      | 'fanfare'
      | 'crit'
      | 'topple',
  ): Promise<void> {
    const ctx = await this.context();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    /** A quick run of notes (rewards). */
    const notes = (fs: number[], gap: number, type: OscillatorType, peak: number, len: number) =>
      fs.forEach((f, i) => {
        const o = ctx.createOscillator();
        o.type = type;
        o.frequency.value = f;
        const g = ctx.createGain();
        const t = now + i * gap;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(peak, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + len);
        o.connect(g).connect(this.master!);
        o.start(t);
        o.stop(t + len + 0.05);
      });
    switch (name) {
      case 'cash':
        notes([1568, 2093], 0.07, 'square', 0.06, 0.25);
        return;
      case 'fanfare':
        notes([523, 659, 784, 1047, 1319], 0.08, 'sawtooth', 0.05, 0.5);
        return;
      case 'crit':
        notes([1760, 2637], 0.03, 'triangle', 0.08, 0.12);
        return;
      case 'topple':
        notes([440, 370, 311, 262, 220], 0.06, 'triangle', 0.08, 0.2);
        return;
      case 'boom': {
        const n = this.noise(ctx, 1.2);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(900, now);
        lp.frequency.exponentialRampToValueAtTime(60, now + 1);
        n.connect(lp).connect(this.envelope(ctx, 0.9, 0.01, 1.1));
        n.start();
        break;
      }
      case 'bang': {
        const n = this.noise(ctx, 0.5);
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 300;
        n.connect(hp).connect(this.envelope(ctx, 1, 0.002, 0.35));
        n.start();
        break;
      }
      case 'whoosh': {
        const n = this.noise(ctx, 0.9);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 2;
        bp.frequency.setValueAtTime(300, now);
        bp.frequency.exponentialRampToValueAtTime(4000, now + 0.4);
        bp.frequency.exponentialRampToValueAtTime(500, now + 0.85);
        n.connect(bp).connect(this.envelope(ctx, 0.6, 0.25, 0.6));
        n.start();
        break;
      }
      case 'shing': {
        for (const f of [2200, 3300, 4950]) {
          const o = ctx.createOscillator();
          o.type = 'triangle';
          o.frequency.setValueAtTime(f, now);
          o.frequency.exponentialRampToValueAtTime(f * 1.05, now + 0.6);
          o.connect(this.envelope(ctx, 0.12, 0.005, 0.9));
          o.start();
          o.stop(now + 1);
        }
        break;
      }
      case 'chime': {
        [880, 1318.5, 1760].forEach((f, i) => {
          const o = ctx.createOscillator();
          o.type = 'sine';
          o.frequency.value = f;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, now + i * 0.09);
          g.gain.exponentialRampToValueAtTime(0.2, now + i * 0.09 + 0.01);
          g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.09 + 0.6);
          o.connect(g).connect(this.master!);
          o.start(now + i * 0.09);
          o.stop(now + i * 0.09 + 0.7);
        });
        break;
      }
      case 'alarm': {
        // A slow two-tone warning klaxon (three rounds).
        for (let i = 0; i < 6; i++) {
          const t = now + i * 0.32;
          const o = ctx.createOscillator();
          o.type = 'square';
          o.frequency.value = i % 2 ? 587 : 784;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(0.07, t + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
          o.connect(g).connect(this.master!);
          o.start(t);
          o.stop(t + 0.31);
        }
        break;
      }
      case 'rewind': {
        // A tape spinning backwards: a warbling falling whine.
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(1400, now);
        o.frequency.exponentialRampToValueAtTime(180, now + 1.2);
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 14;
        const depth = ctx.createGain();
        depth.gain.value = 60;
        lfo.connect(depth).connect(o.frequency);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.06, now + 0.05);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.25);
        o.connect(g).connect(this.master!);
        o.start(now);
        lfo.start(now);
        o.stop(now + 1.3);
        lfo.stop(now + 1.3);
        break;
      }
      case 'beat': {
        for (let i = 0; i < 8; i++) {
          const t = now + i * 0.25;
          const o = ctx.createOscillator();
          o.frequency.setValueAtTime(150, t);
          o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(i % 2 ? 0.35 : 0.6, t + 0.005);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
          o.connect(g).connect(this.master!);
          o.start(t);
          o.stop(t + 0.22);
        }
        break;
      }
      case 'creep':
        this.alienVoice(0.08);
        break;
      case 'static': {
        const n = this.noise(ctx, 1.6);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 2500;
        bp.Q.value = 0.7;
        n.connect(bp).connect(this.envelope(ctx, 0.25, 0.02, 1.5));
        n.start();
        break;
      }
    }
  }
}
