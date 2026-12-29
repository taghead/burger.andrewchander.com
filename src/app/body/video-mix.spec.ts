import { TestBed } from '@angular/core/testing';
import { BASE_VOLUME, REMIX_FLOOR, VideoMix, mixRate, mixVolume, nearestYtRate } from './video-mix';
import { Game } from '../game/game';
import { CHAPTERS } from '../game/story';
import { MAX_SAMPLES } from '../remix/remix';

describe('VideoMix', () => {
  it('plays videos quieter, then very quiet as the remix fills up, and silent in cutscenes', () => {
    expect(mixVolume(0, 0, false)).toBe(BASE_VOLUME);
    expect(BASE_VOLUME).toBeLessThan(0.6);
    expect(mixVolume(0.5, 3, false)).toBeLessThan(BASE_VOLUME);
    expect(mixVolume(1, MAX_SAMPLES, false)).toBe(REMIX_FLOOR);
    expect(REMIX_FLOOR).toBeLessThanOrEqual(0.05);
    expect(mixVolume(0, 0, true)).toBe(0);
  });

  it('speeds up with the genre and the hype, slows down with dread and grief', () => {
    const calm = { genre: 'house', act: 0, mult: 1, grief: false } as const;
    expect(mixRate(calm)).toBe(1);
    expect(mixRate({ ...calm, genre: 'eurobeat' })).toBeGreaterThan(1);
    expect(mixRate({ ...calm, genre: 'horror' })).toBeLessThan(1);
    expect(mixRate({ ...calm, mult: 5 })).toBeGreaterThan(mixRate({ ...calm, mult: 3 }));
    expect(mixRate({ ...calm, act: 4 })).toBeLessThan(mixRate({ ...calm, act: 2 }));
    expect(mixRate({ ...calm, grief: true })).toBeLessThan(1);
    expect(mixRate({ genre: 'metal', act: 0, mult: 6, grief: false })).toBeLessThanOrEqual(2);
    expect(mixRate({ genre: 'horror', act: 4, mult: 1, grief: true })).toBeGreaterThanOrEqual(0.5);
    expect(nearestYtRate(1.18)).toBe(1.25);
    expect(nearestYtRate(0.8)).toBe(0.75);
  });

  it('mutes videos while a chapter plays and gives back only the sound it took', () => {
    const host = document.createElement('app-body');
    const ours = document.createElement('video');
    const theirs = document.createElement('video');
    theirs.muted = true; // muted by the viewer
    host.append(ours, theirs);
    document.body.append(host);
    const mix = TestBed.inject(VideoMix);
    const game = TestBed.inject(Game);
    TestBed.tick();
    expect(ours.volume).toBeCloseTo(BASE_VOLUME);
    game.chapter.set(CHAPTERS[0]!);
    TestBed.tick();
    expect(mix.cutscene()).toBe(true);
    expect(ours.muted).toBe(true);
    game.chapter.set(null);
    TestBed.tick();
    expect(ours.muted).toBe(false);
    expect(theirs.muted).toBe(true);
    host.remove();
  });
});
