import { DestroyRef, Injectable, computed, effect, inject, signal } from '@angular/core';
import { Sound } from '../effects/sound.service';
import { Game } from '../game/game';
import { Visualizer } from '../visualizer/visualizer.service';
import { GENRE_NAMES } from '../game/art';
import { logReference } from '../references';
import { GROOVES, Groove, chordFor, grooveBpm, hz, patternsFor, sampleRate } from './grooves';
import {
  DELIVERY,
  SPEECH_THRESHOLD,
  VocalStyle,
  perform,
  phrasesFrom,
  speechiness,
} from './lyrics';

/**
 * Remix: after a while in the burger game, the videos slowly fade down and turn
 * into music. Short snapshots of the clips' audio are sampled into a small bank
 * (perpetually: quiet ones are skipped, and past the cap the oldest drop off), and a
 * beat sequencer chops them into a loop that speeds up with your combo. The loop takes on
 * the current stage's music genre (eurobeat, chiptune, jazz, metal…; see grooves.ts): its
 * drums, bass line, chords and lead, with the sampled slices pitched into its key and
 * crushed, filtered, distorted or reversed to match.
 *
 * Only clips played from this server can be sampled (browsers don't let a page read
 * a YouTube embed's audio); embeds are only turned down. With nothing to sample yet,
 * the loop uses synth stabs instead.
 */

/** Presses in a session before the remix starts. */
export const REMIX_START = 30;
/** Presses after that for the remix to reach full strength. */
export const REMIX_RAMP = 150;
/** The sample bank's cap: past it, the oldest sample is dropped. */
export const MAX_SAMPLES = 12;
/** Snapshots quieter than this (RMS) are skipped. */
export const MIN_RMS = 0.02;
/** How quiet the videos get at full strength (0..1). */
export const FLOOR_VOLUME = 0.15;

/** 0 before the remix starts, rising to 1 over the ramp. */
export function intensity(presses: number): number {
  return Math.max(0, Math.min(1, (presses - REMIX_START) / REMIX_RAMP));
}

/** Video volume for an intensity. */
export function videoVolume(i: number): number {
  return 1 - (1 - FLOOR_VOLUME) * i;
}

/** Tempo: 96 BPM, faster with the combo, up to 160. */
export function bpm(combo: number): number {
  return Math.min(160, 96 + combo * 2);
}

export function rms(data: Float32Array): number {
  let sum = 0;
  for (const v of data) sum += v * v;
  return Math.sqrt(sum / Math.max(1, data.length));
}

/** A bounded bank of samples: the newest kept, the oldest dropped past the cap. */
export class SampleBank<T> {
  private items: T[] = [];
  constructor(private readonly cap = MAX_SAMPLES) {}
  get size(): number {
    return this.items.length;
  }
  add(item: T): void {
    this.items.push(item);
    if (this.items.length > this.cap) this.items.splice(0, this.items.length - this.cap);
  }
  pick(random: () => number = Math.random): T | undefined {
    return this.items[Math.floor(random() * this.items.length)];
  }
  clear(): void {
    this.items = [];
  }
}

/** One bar (16 steps): which steps chop a sample, at what speed. Evolves every bar. */
export interface Bar {
  chops: { step: number; rate: number; long: boolean }[];
  hats: boolean[];
}

const RATES = [0.5, 1, 1, 1, 1.5, 2];

export function newBar(i: number, random: () => number = Math.random): Bar {
  // more chops as the remix grows: 3 at the start, up to 8
  const count = 3 + Math.round(i * 5);
  const steps = new Set<number>();
  while (steps.size < count) steps.add(Math.floor(random() * 16));
  return {
    chops: [...steps]
      .sort((a, b) => a - b)
      .map((step) => ({
        step,
        rate: RATES[Math.floor(random() * RATES.length)] ?? 1,
        long: random() < 0.3,
      })),
    hats: Array.from({ length: 16 }, (_, s) => s % 2 === 1 || (i > 0.5 && random() < 0.3)),
  };
}

const KEY = 'burger.remix';

@Injectable({ providedIn: 'root' })
export class Remix {
  private readonly game = inject(Game);
  private readonly sound = inject(Sound);
  private readonly visualizer = inject(Visualizer);

  /** Switched from the side menu; on by default. */
  readonly enabled = signal(Remix.load());
  /** Presses this session (resets on reload). */
  readonly presses = signal(0);
  readonly level = computed(() => (this.live() ? intensity(this.presses()) : 0));
  readonly samples = signal(0);
  /** The current stage's genre and its groove. */
  readonly genre = computed(() => this.game.scene()?.genre ?? 'house');
  readonly genreName = computed(() => GENRE_NAMES[this.genre()]);
  private readonly groove = computed(() => GROOVES[this.genre()]);
  readonly tempo = computed(() => grooveBpm(this.groove(), this.game.combo()));
  /** Running: game on, sounds on, remix on, and far enough in. */
  readonly live = computed(
    () =>
      this.enabled() &&
      this.game.playing() &&
      this.sound.enabled() &&
      intensity(this.presses()) > 0,
  );

  private readonly bank = new SampleBank<AudioBuffer>();
  /** Snapshots that sounded like speech, for vocal chops. */
  private readonly voiceBank = new SampleBank<AudioBuffer>(6);
  readonly voices = signal(0);
  /** Hooky words from the current clip's text, for the vocals. */
  readonly words = signal<string[]>(['burger']);
  private wordIndex = 0;

  /** The clip changed: pick new words from its text. */
  setWords(texts: readonly (string | null | undefined)[]): void {
    this.words.set(phrasesFrom(texts));
    this.wordIndex = 0;
  }
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private sampler: ReturnType<typeof setInterval> | null = null;
  private nextTime = 0;
  private step = 0;
  private bar: Bar = newBar(0);
  private barCount = 0;
  /** The groove in use (switches on a bar line). */
  private playing: Groove = GROOVES.house;
  private reverb: ConvolverNode | null = null;
  private send: GainNode | null = null;
  private shaper: WaveShaperNode | null = null;
  private crusher: WaveShaperNode | null = null;
  private readonly reversed = new WeakMap<AudioBuffer, AudioBuffer>();
  private lastGenre = '';
  private announced = false;

  constructor() {
    effect(() => (this.live() ? void this.start() : this.stop()));
    // Turn the videos down as the remix grows (and back up when it stops).
    // Video volume, mute and speed live in VideoMix (body/video-mix.ts).
    // No vocals over a story chapter.
    effect(() => {
      if (this.game.chapter()) Remix.hush();
    });
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  private static load(): boolean {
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
      /* fine */
    }
  }

  /** Called on every press of Consume Another. */
  pressed(): void {
    if (this.game.playing()) this.presses.update((n) => n + 1);
  }

  private async start(): Promise<void> {
    if (this.timer) return;
    const ctx = await this.visualizer.context();
    if (!ctx || !this.live() || this.timer) return;
    this.ctx = ctx;
    this.out ??= ctx.createGain();
    this.out.connect(ctx.destination);
    if (!this.reverb) {
      // A small generated room: decaying noise as the impulse response.
      const len = Math.floor(ctx.sampleRate * 2.2);
      const ir = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = ir.getChannelData(c);
        for (let k = 0; k < len; k++) d[k] = (Math.random() * 2 - 1) * (1 - k / len) ** 3;
      }
      this.reverb = ctx.createConvolver();
      this.reverb.buffer = ir;
      this.send = ctx.createGain();
      this.send.connect(this.reverb).connect(this.out);
      this.shaper = ctx.createWaveShaper();
      this.shaper.curve = curve((x) => Math.tanh(x * 6));
      this.shaper.connect(this.out);
      this.crusher = ctx.createWaveShaper();
      this.crusher.curve = curve((x) => Math.round(x * 6) / 6);
      this.crusher.connect(this.out);
    }
    this.nextTime = ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 25);
    this.sampler = setInterval(() => this.takeSample(), 1500);
    if (!this.announced) {
      this.announced = true;
      this.game.flash('🎛 The burgers are turning into music…');
    }
  }

  /** Stop any vocal mid-word. */
  private static hush(): void {
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
  }

  private stop(): void {
    Remix.hush();
    if (this.timer) clearInterval(this.timer);
    if (this.sampler) clearInterval(this.sampler);
    this.timer = this.sampler = null;
    this.out?.disconnect();
  }

  /** Perpetual sampling: a snapshot every 1.5 s, if it isn't silence. */
  private takeSample(): void {
    const ctx = this.ctx;
    const data = this.visualizer.capture();
    if (!ctx || !data || rms(data) < MIN_RMS) return;
    const buffer = ctx.createBuffer(1, data.length, ctx.sampleRate);
    buffer.copyToChannel(data, 0);
    this.bank.add(buffer);
    this.samples.set(this.bank.size);
    if (speechiness(data, ctx.sampleRate) >= SPEECH_THRESHOLD) {
      this.voiceBank.add(buffer);
      this.voices.set(this.voiceBank.size);
    }
  }

  /** The look-ahead scheduler: books the next ~120 ms of steps. */
  private schedule(): void {
    const ctx = this.ctx;
    if (!ctx || !this.out) return;
    const i = this.level();
    this.out.gain.setTargetAtTime(0.12 + 0.45 * i, ctx.currentTime, 0.5);
    const stepLen = 60 / this.tempo() / 4;
    while (this.nextTime < ctx.currentTime + 0.12) {
      if (this.step === 0) this.nextBar();
      const g = this.playing;
      // swing: the off-beat 8ths come a little late
      const late = this.step % 4 === 2 ? g.swing * stepLen : 0;
      this.playStep(ctx, this.step, this.nextTime + late, stepLen, i);
      this.nextTime += stepLen;
      this.step = (this.step + 1) % 16;
    }
  }

  /** A new bar: maybe a new genre (the stage changed), a new chop pattern. */
  private nextBar(): void {
    this.bar = newBar(this.level());
    this.barCount++;
    const genre = this.genre();
    if (genre !== this.lastGenre) {
      this.lastGenre = genre;
      this.playing = GROOVES[genre];
      this.send?.gain.setTargetAtTime(this.playing.space, this.ctx!.currentTime, 0.3);
      const level = this.game.scene();
      if (level)
        logReference(`Remix: ${GENRE_NAMES[genre]}`, `for ${level.ref.work}`, {
          work: `${GENRE_NAMES[genre]} (the genre, no melody copied)`,
          note: `the remix takes on the sound of ${level.ref.work}`,
        });
    }
  }

  private playStep(ctx: AudioContext, step: number, t: number, len: number, i: number): void {
    const g = patternsFor(this.playing, this.barCount);
    if (g.builds) this.buildStep(ctx, step, t, len);
    if (g.vocal !== 'none') this.vocalStep(ctx, g.vocal, step, t, len);
    const at = (p: string) => p[step] ?? '.';
    const chord = chordFor(g, this.barCount);
    if (at(g.kick) !== '.') this.kick(ctx, t, at(g.kick) === 'x' ? 1 : 0.5);
    if (at(g.snare) !== '.') this.snare(ctx, t, at(g.snare) === 'x' ? 1 : 0.45);
    if (at(g.hat) !== '.' || (g.hat.includes('x') && this.bar.hats[step] && i > 0.6))
      this.hat(ctx, t, at(g.hat) === 'o' ? 0.5 : 1);
    const b = at(g.bass);
    if (b !== '.') {
      const d = b === 'o' ? chord[0]! : chord[0]! + Number(b);
      this.tone(ctx, t, hz(g, d, b === 'o' ? 1 : 0), len * 1.6, g.bassWave, g.dist ? 0.28 : 0.4, {
        filter: 900,
        dist: g.dist,
      });
    }
    const c = at(g.chords);
    if (c !== '.') {
      const hold = c === 'l' ? len * 8 : len * 1.2;
      for (const d of chord)
        for (const detune of g.supersaw ? [-14, 0, 14] : [0])
          this.tone(ctx, t, hz(g, d, g.dist ? 1 : 2), hold, g.chordWave, g.supersaw ? 0.05 : 0.09, {
            filter: g.pad ? 1400 : 2600,
            dist: g.dist,
            attack: c === 'l' ? 0.08 : 0.004,
            cents: detune,
            formant: g.formant,
            wet: true,
          });
    }
    if (g.pad && step === 0)
      for (const d of chord)
        this.tone(ctx, t, hz(g, d, 1), len * 16, 'sawtooth', 0.05, {
          filter: 800,
          attack: 0.6,
          detune: 9,
          wet: true,
        });
    this.leadStep(ctx, g, step, t, len, chord);
    if (g.drone && step === 0) {
      this.tone(ctx, t, g.root, len * 16, 'sine', 0.3, { attack: 1.2, detune: 6, wet: true });
      if (Math.random() < 0.5) this.metal(ctx, t + len * Math.floor(Math.random() * 16));
    }
    if (g.crackle && Math.random() < 0.5) this.noise(ctx, t, 0.01, 'highpass', 3000, 0.06);
    const chop = this.bar.chops.find((x) => x.step === step);
    if (chop)
      this.chop(ctx, t, chop.long ? len * 2 : len, sampleRate(g, this.barCount, chop.step), i);
  }

  /** The genre's lead: arpeggios, a simple melody, a whistle or a flute. */
  private leadStep(
    ctx: AudioContext,
    g: Groove,
    step: number,
    t: number,
    len: number,
    chord: number[],
  ): void {
    switch (g.lead) {
      case 'arp':
        this.tone(
          ctx,
          t,
          hz(g, chord[step % chord.length]!, step % 8 < 4 ? 2 : 3),
          len * 0.9,
          'square',
          0.06,
        );
        break;
      case 'melody':
        if (step % 2 === 0 && this.bar.hats[step + 1])
          this.tone(
            ctx,
            t,
            hz(g, chord[0]! + ((step * 5 + this.barCount * 3) % 8), 2),
            len * 2,
            'square',
            0.06,
            {
              filter: 3000,
              wet: true,
            },
          );
        break;
      case 'whistle':
        if (step === 0 || step === 6 || step === 10)
          this.tone(
            ctx,
            t,
            hz(g, chord[0]! + [4, 2, 0][Math.floor(step / 5)]!, 3),
            len * 5,
            'sine',
            0.08,
            {
              vibrato: 6,
              attack: 0.05,
              wet: true,
            },
          );
        break;
      case 'whine':
        // a high sine that glides between notes (G-funk)
        if (step === 0 || step === 6 || step === 10)
          this.tone(
            ctx,
            t,
            hz(g, chord[0]! + [4, 6, 4][Math.floor(step / 5)]!, 3),
            len * 5,
            'sine',
            0.07,
            {
              vibrato: 5,
              glide: hz(g, chord[0]! + [2, 4, 7][Math.floor(step / 5)]!, 3),
              attack: 0.04,
            },
          );
        break;
      case 'hoover':
        // three detuned saws that swoop down into the note (hard trance)
        if (step === 0 || step === 8)
          for (const cents of [-25, 0, 25])
            this.tone(ctx, t, hz(g, chord[0]!, 2), len * 7, 'sawtooth', 0.05, {
              from: hz(g, chord[0]!, 2) * 1.5,
              cents,
              filter: 2400,
              wet: true,
            });
        break;
      case 'harp':
        // plucked arpeggio up the chord, in 8ths
        if (step % 2 === 0)
          this.tone(
            ctx,
            t,
            hz(g, chord[(step / 2) % chord.length]!, 2 + (step >= 8 ? 1 : 0)),
            len * 6,
            'triangle',
            0.07,
            {
              wet: true,
            },
          );
        break;
      case 'fanfare': {
        // a brassy call: root, fifth, octave
        const at = [0, 3, 4, 6, 8, 12].indexOf(step);
        if (at >= 0)
          this.tone(
            ctx,
            t,
            hz(g, chord[0]! + [0, 4, 7, 4, 5, 4][at]!, 2),
            len * (at === 3 ? 2 : 1.6),
            'square',
            0.06,
            {
              filter: 2200,
              vibrato: 5,
              wet: true,
            },
          );
        break;
      }
      case 'chant':
        // a held "aah" on root and fifth (monks)
        if (step === 0)
          for (const d of [chord[0]!, chord[0]! + 4])
            this.tone(ctx, t, hz(g, d, 1), len * 15, 'sawtooth', 0.06, {
              formant: true,
              attack: 0.4,
              wet: true,
            });
        break;
      case 'bleep':
        // short futuristic blips
        if (this.bar.hats[step] && step % 3 === 0)
          this.tone(ctx, t, hz(g, chord[step % chord.length]!, 4), len * 0.5, 'sine', 0.05);
        break;
      case 'flute':
        if (step === 0 || step === 10)
          this.tone(ctx, t, hz(g, chord[0]! + (step ? 2 : 4), 3), len * 6, 'sine', 0.08, {
            vibrato: 4,
            attack: 0.12,
            breath: true,
            wet: true,
          });
        break;
    }
  }

  /** EDM and hard trance: two bars of build-up (snare roll, riser), then the drop. */
  private buildStep(ctx: AudioContext, step: number, t: number, len: number): void {
    const bar = this.barCount % 8;
    if (bar === 6 || bar === 7) {
      const k = (bar - 6 + step / 16) / 2; // 0 → 1 across the build
      if (bar === 7 || step % 2 === 0) this.noise(ctx, t, 0.06, 'bandpass', 1800, 0.12 + 0.35 * k);
      if (step % 4 === 0) this.noise(ctx, t, len * 4, 'bandpass', 600 + 5000 * k, 0.05 + 0.1 * k);
    }
    if (bar === 0 && step === 0) this.noise(ctx, t, 1.6, 'highpass', 5000, 0.25); // crash on the drop
  }

  /**
   * Vocals: the clip's words through the browser's speech voice in the genre's style, and
   * chops of snapshots that sounded like speech. None while a story chapter is on.
   */
  private vocalStep(
    ctx: AudioContext,
    style: VocalStyle,
    step: number,
    t: number,
    len: number,
  ): void {
    if (style === 'none' || this.game.chapter()) return;
    const d = DELIVERY[style];
    if (step === 0 && this.barCount % d.every === 0) this.speak(ctx, style, t);
    const voice = this.voiceBank.pick();
    if (!voice) return;
    const chopAt =
      style === 'stutter'
        ? [12, 13, 14]
        : style === 'chant'
          ? [0]
          : style === 'rap'
            ? [6, 14]
            : [8];
    if (chopAt.includes(step)) {
      const src = ctx.createBufferSource();
      src.buffer = voice;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 1200;
      f.Q.value = 0.7;
      const hold = style === 'chant' ? len * 12 : style === 'stutter' ? len * 0.8 : len * 2;
      const env = this.env(ctx, t, style === 'whisper' ? 0.3 : 0.6, hold);
      if (this.send && style === 'chant') env.connect(this.send);
      src.connect(f).connect(env);
      // stutters restart from the same spot; others from somewhere in the snapshot
      const offset = style === 'stutter' ? 0.1 : Math.random() * Math.max(0, voice.duration - hold);
      src.playbackRate.value = style === 'chant' ? 0.75 : 1;
      src.start(t, offset, hold + 0.02);
    }
  }

  /** Say the next hook word, timed to land on the beat. */
  private speak(ctx: AudioContext, style: Exclude<VocalStyle, 'none'>, t: number): void {
    const synth = typeof speechSynthesis === 'undefined' ? null : speechSynthesis;
    if (!synth || synth.pending || synth.speaking) return;
    const words = this.words();
    const phrase = words[this.wordIndex++ % words.length] ?? 'burger';
    const d = DELIVERY[style];
    const u = new SpeechSynthesisUtterance(perform(phrase, style));
    u.rate = d.rate;
    u.pitch = d.pitch;
    u.volume = d.volume;
    const voice = synth.getVoices().find((v) => v.lang.startsWith('en'));
    if (voice) u.voice = voice;
    setTimeout(() => synth.speak(u), Math.max(0, (t - ctx.currentTime) * 1000));
  }

  /** One synth note. */
  private tone(
    ctx: AudioContext,
    t: number,
    freq: number,
    length: number,
    type: OscillatorType,
    peak: number,
    o: {
      filter?: number;
      dist?: boolean;
      attack?: number;
      detune?: number;
      vibrato?: number;
      breath?: boolean;
      wet?: boolean;
      /** Fixed detune in cents (supersaws, hoovers). */
      cents?: number;
      /** Formant filtering ("aah"). */
      formant?: boolean | undefined;
      /** Glide to this frequency (portamento). */
      glide?: number;
      /** Start from this frequency and swoop into the note. */
      from?: number;
    } = {},
  ): void {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(o.from ?? freq, t);
    if (o.from) osc.frequency.exponentialRampToValueAtTime(freq, t + 0.12);
    if (o.glide) osc.frequency.exponentialRampToValueAtTime(o.glide, t + Math.min(length, 0.25));
    if (o.detune) osc.detune.setValueAtTime((Math.random() * 2 - 1) * o.detune, t);
    if (o.cents) osc.detune.setValueAtTime(o.cents, t);
    let node: AudioNode = osc;
    if (o.formant) {
      // two vowel formants mixed: roughly "aah"
      const mix = ctx.createGain();
      for (const [f, q] of [
        [730, 6],
        [1090, 8],
      ] as const) {
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = f;
        bp.Q.value = q;
        osc.connect(bp).connect(mix);
      }
      mix.gain.value = 3;
      node = mix;
    }
    if (o.vibrato) {
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      lfo.frequency.value = o.vibrato;
      depth.gain.value = freq * 0.012;
      lfo.connect(depth).connect(osc.frequency);
      lfo.start(t);
      lfo.stop(t + length + 0.05);
    }
    if (o.filter) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = o.filter;
      node = node.connect(f);
    }
    const g = ctx.createGain();
    const attack = o.attack ?? 0.005;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(length, attack + 0.02));
    node.connect(g);
    g.connect(o.dist && this.shaper ? this.shaper : this.out!);
    if (o.wet && this.send) g.connect(this.send);
    if (o.breath) this.noise(ctx, t, Math.min(length, 0.4), 'bandpass', freq * 2, peak * 0.4);
    osc.start(t);
    osc.stop(t + length + 0.05);
  }

  /** A stray metallic hit (horror): inharmonic partials, a long ring. */
  private metal(ctx: AudioContext, t: number): void {
    for (const f of [311, 467, 739, 1123])
      this.tone(ctx, t, f * (0.9 + Math.random() * 0.2), 1.6, 'sine', 0.03, { wet: true });
  }

  private env(ctx: AudioContext, t: number, peak: number, length: number): GainNode {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    g.connect(this.out!);
    return g;
  }

  private kick(ctx: AudioContext, t: number, vel = 1): void {
    const kit = this.playing.kit;
    const o = ctx.createOscillator();
    const [from, to, len] =
      kit === 'taiko'
        ? [110, 48, 0.7]
        : kit === 'timpani'
          ? [80, 62, 1.1]
          : kit === 'chip'
            ? [200, 60, 0.12]
            : kit === 'jazz'
              ? [110, 55, 0.2]
              : kit === 'hard'
                ? [180, 42, 0.4]
                : [140, 45, 0.25];
    if (kit === 'chip') o.type = 'square';
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + len * 0.5);
    const env = this.env(ctx, t, (kit === 'chip' ? 0.35 : 0.9) * vel, len);
    o.connect(env);
    if (kit === 'hard' && this.shaper) {
      // the distorted hardstyle kick
      env.disconnect();
      env.connect(this.shaper);
    }
    if (kit === 'taiko') this.noise(ctx, t, 0.08, 'lowpass', 400, 0.5 * vel);
    o.start(t);
    o.stop(t + len + 0.01);
  }

  private noise(
    ctx: AudioContext,
    t: number,
    length: number,
    type: BiquadFilterType,
    freq: number,
    peak: number,
  ): void {
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
    const d = buffer.getChannelData(0);
    for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    src.connect(f).connect(this.env(ctx, t, peak, length));
    src.start(t);
  }

  private hat(ctx: AudioContext, t: number, vel = 1): void {
    const kit = this.playing.kit;
    if (kit === 'taiko') {
      // a wooden clack on the rim
      this.tone(ctx, t, 1800, 0.04, 'sine', 0.2 * vel);
      return;
    }
    if (kit === 'jazz') {
      // a ride cymbal: metallic partials, a longer ring
      for (const f of [3150, 4720])
        this.tone(ctx, t, f, 0.35, 'square', 0.015 * vel, { filter: 9000 });
      this.noise(ctx, t, 0.3, 'highpass', 8000, 0.08 * vel);
      return;
    }
    this.noise(ctx, t, kit === 'chip' ? 0.03 : 0.05, 'highpass', 7000, 0.25 * vel);
  }

  private snare(ctx: AudioContext, t: number, vel = 1): void {
    const kit = this.playing.kit;
    if (kit === 'jazz') return this.noise(ctx, t, 0.22, 'highpass', 2500, 0.22 * vel); // brushes
    if (kit === 'chip') return this.noise(ctx, t, 0.08, 'highpass', 3000, 0.3 * vel);
    const gated = this.playing.space > 0.4 && kit === '808';
    this.noise(ctx, t, gated ? 0.32 : 0.18, 'bandpass', 1500, 0.5 * vel);
  }

  /** A slice of a sampled clip (or a synth stab while the bank is empty). */
  private chop(ctx: AudioContext, t: number, len: number, rate: number, i: number): void {
    const sample = this.bank.pick();
    if (!sample) {
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = 220 * rate;
      o.connect(this.env(ctx, t, 0.15, len));
      o.start(t);
      o.stop(t + len + 0.01);
      return;
    }
    const fx = this.playing.sampleFx;
    const src = ctx.createBufferSource();
    src.buffer = fx === 'reverse' ? this.reverse(ctx, sample) : sample;
    src.playbackRate.value = rate;
    const offset = Math.random() * Math.max(0, sample.duration - len * rate);
    const env = this.env(ctx, t, 0.5 + 0.4 * i, len);
    let node: AudioNode = src;
    if (fx === 'lowpass' || fx === 'tape' || fx === 'reverse') {
      const f = ctx.createBiquadFilter();
      f.type = fx === 'tape' ? 'bandpass' : 'lowpass';
      f.frequency.value = fx === 'tape' ? 1600 : 1200;
      node = node.connect(f);
    }
    if ((fx === 'distort' || fx === 'crush') && this.shaper && this.crusher) {
      // to the shaper instead of straight out
      env.disconnect();
      env.connect(fx === 'crush' ? this.crusher : this.shaper);
    }
    if (this.send && this.playing.space > 0.3) env.connect(this.send);
    node.connect(env);
    src.start(t, offset, len * rate + 0.02);
  }

  /** A reversed copy of a sample (cached). */
  private reverse(ctx: AudioContext, b: AudioBuffer): AudioBuffer {
    let r = this.reversed.get(b);
    if (!r) {
      r = ctx.createBuffer(1, b.length, b.sampleRate);
      const d = Float32Array.from(b.getChannelData(0)).reverse();
      r.copyToChannel(d, 0);
      this.reversed.set(b, r);
    }
    return r;
  }
}

/** A wave-shaper curve from a function on [-1, 1]. */
function curve(f: (x: number) => number): Float32Array<ArrayBuffer> {
  const n = 1024;
  const out = new Float32Array(n);
  for (let k = 0; k < n; k++) out[k] = f((k / (n - 1)) * 2 - 1);
  return out;
}
