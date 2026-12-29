/**
 * The remix's grooves, one per music genre (see game/art.ts). Genre-level only: tempo,
 * drum patterns, a bass line, chord rhythm, a scale and a chord progression. No melody is
 * copied from anything. Patterns are 16 steps (one bar of 16ths):
 *   drums  'x' hit, 'o' soft hit, '.' rest
 *   bass   a scale degree above the chord root ('0'–'7'), 'o' the root an octave up, '.' rest
 *   chords 'x' a stab, 'l' a long chord (held to the next one), '.' rest
 */
import { Genre } from '../game/art';
import { VocalStyle } from './lyrics';

export const SCALES = {
  minor: [0, 2, 3, 5, 7, 8, 10],
  major: [0, 2, 4, 5, 7, 9, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
  phrygianDominant: [0, 1, 4, 5, 7, 8, 10],
  /** A Japanese pentatonic (in scale). */
  in: [0, 1, 5, 7, 8],
  majorPent: [0, 2, 4, 7, 9],
  minorPent: [0, 3, 5, 7, 10],
} as const;

export type Kit = '808' | 'acoustic' | 'chip' | 'taiko' | 'timpani' | 'jazz' | 'hard' | 'none';
export type Lead =
  | 'arp'
  | 'melody'
  | 'whistle'
  | 'flute'
  | 'whine'
  | 'hoover'
  | 'harp'
  | 'fanfare'
  | 'chant'
  | 'bleep'
  | 'none';
export type SampleFx = 'none' | 'crush' | 'lowpass' | 'distort' | 'reverse' | 'tape';

export interface Groove {
  /** BPM at no combo → at a big combo. */
  bpm: readonly [number, number];
  /** Delay of the off-beat 8ths, as a fraction of a 16th (jazz swing ≈ 0.33). */
  swing: number;
  kick: string;
  snare: string;
  hat: string;
  bass: string;
  chords: string;
  scale: readonly number[];
  /** Chord roots per bar, as scale degrees. */
  progression: readonly number[];
  /** The bass root in Hz. */
  root: number;
  bassWave: OscillatorType;
  chordWave: OscillatorType;
  /** Add the 7th to chords. */
  sevenths: boolean;
  lead: Lead;
  kit: Kit;
  /** Distorted bass/chords (power chords). */
  dist: boolean;
  /** Long ambient pad under everything. */
  pad: boolean;
  /** Low drone and stray metallic hits (horror). */
  drone: boolean;
  /** Vinyl crackle (lo-fi). */
  crackle: boolean;
  /** Reverb send, 0–1. */
  space: number;
  /** What happens to slices of the sampled clips. */
  sampleFx: SampleFx;
  /** How the vocals are delivered (see lyrics.ts). */
  vocal: VocalStyle;
  /** Patterns swapped in for every other pair of bars (lurches, half-time breaks). */
  alt?: Partial<Pick<Groove, 'kick' | 'snare' | 'hat' | 'bass' | 'chords'>>;
  /** Chords as three detuned saws. */
  supersaw?: boolean;
  /** Formant ("aah") filtering on chords: choirs and chants. */
  formant?: boolean;
  /** Eight-bar build-ups and drops (risers, snare rolls, a crash). */
  builds?: boolean;
}

const base: Groove = {
  bpm: [120, 140],
  swing: 0,
  kick: 'x...x...x...x...',
  snare: '....x.......x...',
  hat: '..x...x...x...x.',
  bass: '..0...0...0...0.',
  chords: '..x...x...x...x.',
  scale: SCALES.minor,
  progression: [0, 5, 3, 4],
  root: 55,
  bassWave: 'sawtooth',
  chordWave: 'sawtooth',
  sevenths: false,
  lead: 'none',
  kit: '808',
  dist: false,
  pad: false,
  drone: false,
  crackle: false,
  space: 0.15,
  sampleFx: 'none',
  vocal: 'sing',
};

const CORE = {
  house: { ...base },
  eurobeat: {
    ...base,
    vocal: 'sing',
    bpm: [152, 168],
    hat: 'x.x.x.x.x.x.x.x.',
    bass: '0o0o0o0o0o0o0o0o',
    chords: 'x...x...x...x...',
    progression: [0, 5, 6, 4],
    lead: 'arp',
    root: 49,
  },
  chiptune: {
    ...base,
    vocal: 'stutter',
    bpm: [140, 172],
    kick: 'x.......x.x.....',
    snare: '....x.......x...',
    hat: 'x.x.x.x.x.x.x.x.',
    bass: '0.0.4.4.0.0.4.4.',
    chords: '................',
    scale: SCALES.major,
    progression: [0, 3, 4, 0],
    bassWave: 'triangle',
    chordWave: 'square',
    lead: 'arp',
    kit: 'chip',
    root: 65,
    space: 0,
    sampleFx: 'crush',
  },
  jazz: {
    ...base,
    vocal: 'sing',
    bpm: [116, 160],
    swing: 0.33,
    kick: 'o...............',
    snare: '..........o.....',
    hat: 'x...x.x.x...x.x.',
    bass: '0...2...4...5...',
    chords: '...x.......x....',
    scale: SCALES.dorian,
    progression: [1, 4, 0, 0],
    bassWave: 'sine',
    chordWave: 'triangle',
    sevenths: true,
    kit: 'jazz',
    root: 55,
    space: 0.3,
    sampleFx: 'tape',
  },
  synthwave: {
    ...base,
    vocal: 'whisper',
    bpm: [96, 116],
    kick: 'x.......x.......',
    snare: '....x.......x...',
    hat: 'x.x.x.x.x.x.x.x.',
    bass: '0.0.0.0.0.0.0.0.',
    chords: 'l...............',
    progression: [0, 5, 2, 6],
    lead: 'melody',
    pad: true,
    root: 55,
    space: 0.45,
    sampleFx: 'lowpass',
  },
  metal: {
    ...base,
    vocal: 'shout',
    bpm: [168, 200],
    kick: 'xxxxxxxxxxxxxxxx',
    snare: '....x.......x...',
    hat: 'x...x...x...x...',
    bass: '00.000.000.00.0.',
    chords: '................',
    scale: SCALES.phrygian,
    progression: [0, 0, 1, 0],
    kit: 'acoustic',
    dist: true,
    root: 41,
    space: 0.1,
    sampleFx: 'distort',
  },
  choir: {
    ...base,
    vocal: 'chant',
    bpm: [72, 92],
    kick: 'x.....x.........',
    snare: '................',
    hat: '................',
    bass: '0...............',
    chords: 'l.......l.......',
    scale: SCALES.harmonicMinor,
    progression: [0, 5, 3, 4],
    chordWave: 'sawtooth',
    kit: 'timpani',
    pad: true,
    root: 41,
    space: 0.7,
    sampleFx: 'lowpass',
  },
  lofi: {
    ...base,
    vocal: 'whisper',
    bpm: [72, 90],
    swing: 0.22,
    kick: 'x......x..x.....',
    snare: '....o.......o...',
    hat: 'o.o.o.o.o.o.o.o.',
    bass: '0.....0...2.....',
    chords: 'l.......l.......',
    scale: SCALES.dorian,
    progression: [0, 3, 1, 4],
    bassWave: 'sine',
    chordWave: 'triangle',
    sevenths: true,
    kit: 'acoustic',
    crackle: true,
    root: 49,
    space: 0.3,
    sampleFx: 'lowpass',
  },
  ragtime: {
    ...base,
    vocal: 'sing',
    bpm: [176, 200],
    swing: 0.15,
    kick: 'x.......x.......',
    snare: '..o...o...o...o.',
    hat: '................',
    bass: '0...4...0...4...',
    chords: '..x...x...x...x.',
    scale: SCALES.major,
    progression: [0, 3, 0, 4],
    bassWave: 'triangle',
    chordWave: 'square',
    sevenths: true,
    lead: 'melody',
    kit: 'jazz',
    root: 65,
    space: 0.1,
    sampleFx: 'tape',
  },
  western: {
    ...base,
    vocal: 'whisper',
    bpm: [92, 112],
    kick: 'x..x..x.x..x..x.',
    snare: '............x...',
    hat: '................',
    bass: '0..0..4.0..0..4.',
    chords: '................',
    scale: SCALES.phrygianDominant,
    progression: [0, 0, 1, 0],
    bassWave: 'triangle',
    lead: 'whistle',
    kit: 'acoustic',
    root: 55,
    space: 0.55,
    sampleFx: 'tape',
  },
  horror: {
    ...base,
    vocal: 'whisper',
    bpm: [60, 76],
    kick: 'x...............',
    snare: '................',
    hat: '................',
    bass: '................',
    chords: '................',
    scale: SCALES.phrygian,
    progression: [0, 1, 0, 6],
    kit: 'timpani',
    drone: true,
    root: 36.7,
    space: 0.8,
    sampleFx: 'reverse',
  },
  taiko: {
    ...base,
    vocal: 'shout',
    bpm: [104, 132],
    kick: 'x..x..x.x.x...x.',
    snare: '................',
    hat: '.x.x.x.x.x.x.x.x',
    bass: '................',
    chords: '................',
    scale: SCALES.in,
    progression: [0, 0, 3, 0],
    lead: 'flute',
    kit: 'taiko',
    root: 55,
    space: 0.5,
    sampleFx: 'lowpass',
  },
  rock: {
    ...base,
    vocal: 'shout',
    bpm: [160, 182],
    kick: 'x.....x.x.......',
    snare: '....x.......x...',
    hat: 'x.x.x.x.x.x.x.x.',
    bass: '0.0.0.0.0.0.0.0.',
    chords: 'x.x.x.x.x.x.x.x.',
    scale: SCALES.major,
    progression: [0, 4, 5, 3],
    lead: 'melody',
    kit: 'acoustic',
    dist: true,
    root: 55,
    space: 0.2,
    sampleFx: 'distort',
  },
} satisfies Partial<Record<Genre, Groove>>;

const EXTRA = {
  acidjazz: {
    ...base,
    bpm: [118, 132],
    swing: 0.12,
    kick: 'x.....x...x.....',
    snare: '....x.......x..o',
    hat: 'xoxoxoxoxoxoxoxo',
    bass: '0.o..0.o0..o.0o.',
    chords: '...x..x....x..x.',
    scale: SCALES.dorian,
    progression: [0, 3, 1, 4],
    bassWave: 'sawtooth',
    chordWave: 'triangle',
    sevenths: true,
    lead: 'melody',
    kit: 'jazz',
    root: 55,
    space: 0.25,
    sampleFx: 'tape',
    vocal: 'sing',
  },
  adventure: {
    ...base,
    bpm: [112, 132],
    kick: 'x.......x.......',
    snare: 'x.xxx.x.x.xxx.x.',
    hat: '................',
    bass: '0...4...0...4...',
    chords: 'x.......x.......',
    scale: SCALES.major,
    progression: [0, 5, 3, 4],
    bassWave: 'triangle',
    chordWave: 'sawtooth',
    lead: 'fanfare',
    kit: 'acoustic',
    root: 55,
    space: 0.45,
    sampleFx: 'lowpass',
    vocal: 'shout',
  },
  twilight: {
    ...base,
    bpm: [76, 92],
    kick: 'x.........x.....',
    snare: '................',
    hat: '................',
    bass: '0.......0.......',
    chords: 'l...............',
    scale: SCALES.harmonicMinor,
    progression: [0, 5, 6, 4],
    chordWave: 'sawtooth',
    lead: 'harp',
    kit: 'timpani',
    pad: true,
    root: 41,
    space: 0.75,
    sampleFx: 'reverse',
    vocal: 'whisper',
  },
  monks: {
    ...base,
    bpm: [84, 100],
    kick: 'x...............',
    snare: '................',
    hat: '................',
    bass: '0...............',
    chords: 'l...............',
    scale: SCALES.dorian,
    progression: [0, 0, 3, 4],
    chordWave: 'sawtooth',
    formant: true,
    lead: 'chant',
    kit: 'taiko',
    root: 49,
    space: 0.85,
    sampleFx: 'lowpass',
    vocal: 'chant',
    // the chant, then the drums come in on the other bars
    alt: {
      kick: 'x..x..x.x.x...x.',
      snare: '....x.......x...',
      hat: 'x.x.x.x.x.x.x.x.',
      bass: '0.0.0.0.0.0.0.0.',
    },
  },
  altmetal: {
    ...base,
    bpm: [176, 200],
    kick: 'xxxxxxxxxxxxxxxx',
    snare: '....x.......x...',
    hat: 'x.x.x.x.x.x.x.x.',
    bass: '0101010101010101',
    chords: '................',
    scale: SCALES.phrygianDominant,
    progression: [0, 1, 0, 4],
    kit: 'acoustic',
    dist: true,
    root: 41,
    space: 0.15,
    sampleFx: 'distort',
    vocal: 'shout',
    // lurch: a sudden half-time stop-start section every other pair of bars
    alt: {
      kick: 'x.......x..x....',
      snare: '........x.......',
      hat: 'x...x...x...x...',
      bass: '0.......4..1....',
    },
  },
  groovemetal: {
    ...base,
    bpm: [112, 126],
    kick: 'x.xx.x..x.xx.x..',
    snare: '....x.......x...',
    hat: 'x.x.x.x.x.x.x.x.',
    bass: '0.00.0..0.00.0..',
    chords: '................',
    scale: SCALES.minorPent,
    progression: [0, 0, 2, 1],
    kit: 'hard',
    dist: true,
    root: 41,
    space: 0.1,
    sampleFx: 'distort',
    vocal: 'shout',
  },
  hiphopfunk: {
    ...base,
    bpm: [96, 106],
    kick: 'x..x..x...x..x..',
    snare: '....x..o....x...',
    hat: 'x.xxx.x.x.xxx.xx',
    bass: '0..0..0...3..0..',
    chords: '................',
    scale: SCALES.minorPent,
    progression: [0, 0, 3, 2],
    bassWave: 'sine',
    lead: 'bleep',
    kit: '808',
    root: 41,
    space: 0.15,
    sampleFx: 'reverse',
    vocal: 'stutter',
  },
  gfunk: {
    ...base,
    bpm: [88, 96],
    swing: 0.18,
    kick: 'x......x..x.....',
    snare: '....x.......x...',
    hat: 'x.x.x.x.x.x.x.x.',
    bass: '0.....0.2...0...',
    chords: 'l.......l.......',
    scale: SCALES.minor,
    progression: [0, 3, 0, 3],
    bassWave: 'sine',
    chordWave: 'triangle',
    sevenths: true,
    lead: 'whine',
    kit: '808',
    root: 43.65,
    space: 0.2,
    sampleFx: 'tape',
    vocal: 'rap',
  },
  edm: {
    ...base,
    bpm: [126, 130],
    kick: 'x...x...x...x...',
    snare: '....x.......x...',
    hat: '..x...x...x...x.',
    bass: '..0...0...0...0.',
    chords: '..x...x...x...x.',
    progression: [0, 5, 3, 4],
    supersaw: true,
    builds: true,
    lead: 'arp',
    root: 49,
    space: 0.35,
    sampleFx: 'lowpass',
    vocal: 'shout',
  },
  hardstyle: {
    ...base,
    bpm: [148, 160],
    kick: 'x...x...x...x...',
    snare: '....x.......x...',
    hat: '..x...x...x...x.',
    bass: '..o...o...o...o.',
    chords: '................',
    progression: [0, 0, 5, 4],
    lead: 'hoover',
    kit: 'hard',
    builds: true,
    root: 49,
    space: 0.3,
    sampleFx: 'crush',
    vocal: 'shout',
  },
} satisfies Partial<Record<Genre, Groove>>;

export const GROOVES: Record<Genre, Groove> = { ...CORE, ...EXTRA };

/** The patterns for bar b (with the groove's variation every other pair of bars). */
export function patternsFor(g: Groove, bar: number): Groove {
  return g.alt && Math.floor(bar / 2) % 2 === 1 ? { ...g, ...g.alt } : g;
}

/** BPM for a groove at this combo. */
export function grooveBpm(g: Groove, combo: number): number {
  const [lo, hi] = g.bpm;
  return Math.round(lo + (hi - lo) * Math.min(1, combo / 40));
}

/** Semitones above the groove's root for a scale degree (wraps into higher octaves). */
export function degree(g: Groove, d: number): number {
  const n = g.scale.length;
  const k = ((d % n) + n) % n;
  return g.scale[k]! + 12 * Math.floor(d / n);
}

/** The chord (scale degrees) for bar b. */
export function chordFor(g: Groove, bar: number): number[] {
  const root = g.progression[bar % g.progression.length]!;
  return g.sevenths ? [root, root + 2, root + 4, root + 6] : [root, root + 2, root + 4];
}

/** Hz for a scale degree, `octaves` above the bass root. */
export function hz(g: Groove, d: number, octaves = 0): number {
  return g.root * 2 ** (degree(g, d) / 12 + octaves);
}

/** A playback rate that puts a sampled slice on a chord tone (0.5–2). */
export function sampleRate(g: Groove, bar: number, pick: number): number {
  const chord = chordFor(g, bar);
  const tone = chord[Math.abs(Math.floor(pick)) % chord.length]!;
  let semis = degree(g, tone) - degree(g, chord[0]!);
  while (semis > 12) semis -= 12;
  return 2 ** (semis / 12) * (pick % 2 < 1 ? 1 : 0.5);
}
