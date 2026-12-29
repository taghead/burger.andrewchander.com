import { ART_INDEX, ART_NAMES, GENRE_NAMES, styleFor } from './art';
import { LEVELS } from './levels';
import { REFS } from './refs';

describe('art styles and music genres', () => {
  it('matches references to their medium and sound', () => {
    expect(styleFor('Initial D', 'drive')).toEqual({ art: 'anime', genre: 'eurobeat' });
    expect(styleFor('Cuphead', 'grill')).toEqual({ art: 'rubberhose', genre: 'ragtime' });
    expect(styleFor('Super Mario Bros.', 'grill')).toEqual({ art: 'pixel', genre: 'chiptune' });
    expect(styleFor('Seven Samurai', 'dungeon')).toEqual({ art: 'noir', genre: 'taiko' });
    expect(styleFor('OutRun', 'drive')).toEqual({ art: 'neon', genre: 'synthwave' });
    expect(styleFor('Spirited Away', 'grill').art).toBe('watercolor');
    expect(styleFor('DOOM', 'dungeon')).toEqual({ art: 'pixel', genre: 'metal' });
    expect(styleFor('Final Fantasy VII', 'dungeon').art).toBe('lowpoly');
    expect(styleFor('Toy Story', 'grill').art).toBe('model');
    expect(styleFor('Okami', 'dungeon').art).toBe('ink');
    expect(styleFor('Cowboy Bebop', 'cockpit')).toEqual({ art: 'anime', genre: 'jazz' });
    expect(styleFor('Spider-Man: Into the Spider-Verse', 'drive').art).toBe('comic');
  });

  it('gives every stage a known style, and uses all of them', () => {
    const arts = new Set(LEVELS.map((l) => l.art));
    const genres = new Set(LEVELS.map((l) => l.genre));
    for (const l of LEVELS) {
      expect(ART_NAMES[l.art]).toBeTruthy();
      expect(GENRE_NAMES[l.genre]).toBeTruthy();
    }
    expect(arts.size).toBe(Object.keys(ART_INDEX).length);
    expect(genres.size).toBe(Object.keys(GENRE_NAMES).length);
    expect(REFS.length).toBeGreaterThan(400);
  });
});
