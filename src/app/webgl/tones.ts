/**
 * The black-and-white styles (film noir and ink) drift between tones every few seconds
 * instead of staying plain grey. CSS filter chains, applied to the scene, the WebGL
 * stage, the background and the player.
 */
export const BW_TONES = {
  silver: 'grayscale(1) contrast(1.25)',
  sepia: 'grayscale(1) sepia(0.9) contrast(1.1)',
  moonlight: 'grayscale(1) sepia(1) hue-rotate(180deg) saturate(2) brightness(0.95)',
  blood: 'grayscale(1) sepia(1) hue-rotate(-50deg) saturate(4) contrast(1.2)',
  nightVision: 'grayscale(1) sepia(1) hue-rotate(70deg) saturate(4) brightness(1.1)',
  violet: 'grayscale(1) sepia(1) hue-rotate(230deg) saturate(3)',
  negative: 'grayscale(1) invert(1) contrast(1.2)',
  harsh: 'grayscale(1) contrast(2.2) brightness(0.9)',
  faded: 'grayscale(1) contrast(0.8) brightness(1.2)',
} as const;

export type Tone = keyof typeof BW_TONES;
export const TONES = Object.keys(BW_TONES) as Tone[];

/** A different tone from the last one. */
export function nextTone(last: Tone, random = Math.random): Tone {
  const others = TONES.filter((t) => t !== last);
  return others[Math.floor(random() * others.length)] ?? 'silver';
}
