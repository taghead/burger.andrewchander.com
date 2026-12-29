import { DELIVERY, SPEECH_THRESHOLD, perform, phrasesFrom, speechiness, stutter } from './lyrics';

describe('lyrics', () => {
  it('picks hooky phrases from a clip’s text, food first, no filler', () => {
    const p = phrasesFrom([
      'SpongeBob SquarePants - Krabby Patty song (Official Video)',
      null,
      'the channel',
    ]);
    expect(p[0]).toBe('Krabby Patty');
    expect(p).toContain('SpongeBob');
    expect(p.map((x) => x.toLowerCase())).not.toContain('official');
    expect(p.map((x) => x.toLowerCase())).not.toContain('the');
    expect(phrasesFrom([])).toEqual(['burger']);
    expect(
      phrasesFrom(['a b c d e f g h i j k l m n o p q r s'.replace(/ /g, 'x ')]).length,
    ).toBeLessThanOrEqual(8);
  });

  it('delivers words in the genre’s style', () => {
    expect(perform('burger', 'shout')).toBe('BURGER!');
    expect(perform('burger', 'chant')).toBe('burger, burger');
    expect(stutter('Big Mac')).toBe('Bi-bi-Big Mac');
    expect(perform('Big Mac', 'stutter')).toBe('Bi-bi-Big Mac');
    expect(DELIVERY.chant.rate).toBeLessThan(DELIVERY.rap.rate);
  });

  it('tells speech-like audio from a steady tone and silence', () => {
    const sr = 16000;
    const n = sr; // one second
    const speechy = new Float32Array(n);
    const tone = new Float32Array(n);
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
    for (let k = 0; k < n; k++) {
      const syllable = Math.max(0, Math.sin((2 * Math.PI * 4 * k) / sr)); // 4 syllables a second
      speechy[k] = syllable * (0.5 * Math.sin((2 * Math.PI * 180 * k) / sr) + 0.2 * rnd());
      tone[k] = 0.5 * Math.sin((2 * Math.PI * 440 * k) / sr);
    }
    expect(speechiness(speechy, sr)).toBeGreaterThanOrEqual(SPEECH_THRESHOLD);
    expect(speechiness(tone, sr)).toBeLessThan(SPEECH_THRESHOLD);
    expect(speechiness(new Float32Array(n), sr)).toBe(0);
  });
});
