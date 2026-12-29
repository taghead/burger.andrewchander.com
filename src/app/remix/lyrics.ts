/**
 * Vocals for the remix. Two sources:
 *
 * 1. Words: hooky words and phrases picked from the clip's own text (its title, source
 *    title, channel and notes), sung, rapped, shouted or chanted by the browser's speech
 *    voice in the style of the genre.
 * 2. Voices: snapshots of a local clip's audio that sound like speech (voice-band energy
 *    that rises and falls at the pace of syllables) become vocal chops. A browser can't
 *    turn a video's audio into text without the microphone, so these are detected as
 *    speech, not recognised as words.
 */

const STOP = new Set(
  'a an and are as at be but by for from has have i in is it its of on or so that the this to was were will with you your we our my me they their them what when where who how why not no yes do does did just can get got very really official video hd 4k full version feat ft vs x part ep episode trailer clip'.split(
    ' ',
  ),
);

/** Food words make the best hooks. */
const HOOKS =
  /burger|borgor|whopper|big mac|mac|patty|cheese|fries|bun|krabby|grill|meal|eat|hungry|delicious|tasty|lunch|dinner|order|consume/i;

/** Up to `max` short phrases (one to three words), hooks first, no repeats. */
export function phrasesFrom(texts: readonly (string | null | undefined)[], max = 8): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const add = (p: string) => {
    const k = p.toLowerCase();
    if (!p || seen.has(k) || out.length >= max) return;
    seen.add(k);
    out.push(p);
  };
  const words = texts
    .filter((t): t is string => !!t)
    .join(' · ')
    .replace(/https?:\/\/\S+/g, ' ')
    .split(/[^\p{L}\p{N}'’]+/u)
    .map((w) => w.replace(/^['’]+|['’]+$/g, ''))
    .filter((w) => w.length > 1 && w.length < 16);
  const keep = words.filter((w) => !STOP.has(w.toLowerCase()));
  // two-word hooks first ("big mac", "krabby patty"), then single hooks, then the rest
  for (let i = 0; i < keep.length - 1; i++) {
    const pair = `${keep[i]} ${keep[i + 1]}`;
    const both = HOOKS.test(keep[i]!) && HOOKS.test(keep[i + 1]!);
    if ((both || /big mac/i.test(pair)) && pair.length <= 20) add(pair);
  }
  for (const w of keep) if (HOOKS.test(w)) add(w);
  for (const w of keep) add(w);
  if (!out.length) add('burger');
  return out;
}

/** How a genre delivers its vocals. */
export type VocalStyle = 'none' | 'shout' | 'rap' | 'chant' | 'stutter' | 'sing' | 'whisper';

export interface Delivery {
  rate: number;
  pitch: number;
  volume: number;
  /** Bars between phrases. */
  every: number;
  /** Repeat the phrase (chants and hype). */
  repeat: number;
  upper: boolean;
}

export const DELIVERY: Record<Exclude<VocalStyle, 'none'>, Delivery> = {
  shout: { rate: 1.25, pitch: 0.6, volume: 0.8, every: 2, repeat: 1, upper: true },
  rap: { rate: 1.15, pitch: 0.85, volume: 0.7, every: 1, repeat: 1, upper: false },
  chant: { rate: 0.55, pitch: 0.2, volume: 0.6, every: 4, repeat: 2, upper: false },
  stutter: { rate: 1.3, pitch: 1.1, volume: 0.7, every: 2, repeat: 1, upper: false },
  sing: { rate: 0.8, pitch: 1.4, volume: 0.6, every: 4, repeat: 1, upper: false },
  whisper: { rate: 0.7, pitch: 0.5, volume: 0.35, every: 4, repeat: 1, upper: false },
};

/** "Burger" → "B-b-burger" (a stutter). */
export function stutter(p: string): string {
  const first = p.split(' ')[0] ?? p;
  const s = first.slice(0, Math.min(2, first.length));
  return `${s}-${s.toLowerCase()}-${p}`;
}

/** The text a delivery actually speaks. */
export function perform(p: string, style: Exclude<VocalStyle, 'none'>): string {
  const d = DELIVERY[style];
  let t = style === 'stutter' ? stutter(p) : p;
  if (d.upper) t = `${t.toUpperCase()}!`;
  return Array.from({ length: d.repeat }, () => t).join(', ');
}

/**
 * Does this snapshot sound like speech? Voice sits in a middling zero-crossing rate, and
 * its loudness rises and falls 2–9 times a second (syllables) with deep dips between.
 */
export function speechiness(data: Float32Array, sampleRate: number): number {
  const frame = Math.max(1, Math.round(sampleRate * 0.02));
  const env: number[] = [];
  let zc = 0;
  for (let i = 0; i + frame <= data.length; i += frame) {
    let e = 0;
    for (let k = i; k < i + frame; k++) {
      const v = data[k]!;
      e += v * v;
      if (k > i && Math.sign(v) !== Math.sign(data[k - 1]!)) zc++;
    }
    env.push(Math.sqrt(e / frame));
  }
  if (env.length < 8) return 0;
  const mean = env.reduce((a, b) => a + b, 0) / env.length;
  if (mean < 0.005) return 0;
  const sd = Math.sqrt(env.reduce((a, b) => a + (b - mean) ** 2, 0) / env.length);
  const depth = Math.min(1, sd / mean); // deep dips between syllables
  let peaks = 0;
  for (let i = 1; i < env.length - 1; i++)
    if (env[i]! > env[i - 1]! && env[i]! >= env[i + 1]! && env[i]! > mean) peaks++;
  const perSecond = peaks / ((env.length * frame) / sampleRate);
  const zcr = zc / data.length; // crossings per sample
  const syllables = perSecond >= 2 && perSecond <= 9 ? 1 : 0.3;
  const voiceBand = zcr > 0.01 && zcr < 0.2 ? 1 : 0.2;
  return +(depth * syllables * voiceBand).toFixed(3);
}

/** Above this, a snapshot is treated as a voice. */
export const SPEECH_THRESHOLD = 0.45;
