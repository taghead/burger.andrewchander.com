import { TestBed } from '@angular/core/testing';
import { Body } from './body';
import { VIDEOS } from '../videos';

describe('Body', () => {
  async function render() {
    const fixture = TestBed.createComponent(Body);
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('shows one sandboxed youtube-nocookie player and the clip title', async () => {
    const { el } = await render();
    const frames = el.querySelectorAll('iframe');
    expect(frames.length).toBe(1);
    expect(frames[0]!.src).toMatch(/^https:\/\/www\.youtube-nocookie\.com\/embed\/[\w-]{11}\?/);
    expect(frames[0]!.getAttribute('sandbox')).toContain('allow-scripts');
    const title = el.querySelector('.now-playing .title')?.textContent?.trim();
    expect(VIDEOS.map((v) => v.title)).toContain(title);
  });

  it('swaps in a fresh iframe with a different clip on every click', async () => {
    const { fixture, el } = await render();
    const button = el.querySelector<HTMLButtonElement>('button.consume')!;
    for (let i = 0; i < 10; i++) {
      const before = el.querySelector('iframe')!;
      button.click();
      await fixture.whenStable();
      const after = el.querySelector('iframe')!;
      expect(el.querySelectorAll('iframe').length).toBe(1);
      expect(after).not.toBe(before); // new element: no Back-history entry
      expect(after.src).not.toBe(before.src);
    }
  });

  it('keeps the same button (and so keyboard focus) across clips', async () => {
    const { fixture, el } = await render();
    const button = el.querySelector<HTMLButtonElement>('button.consume')!;
    button.focus();
    button.click();
    await fixture.whenStable();
    expect(el.querySelector('button.consume')).toBe(button);
    expect(document.activeElement).toBe(button);
  });

  it('shows a 1-based counter', async () => {
    const { el } = await render();
    const match = el.querySelector('.now-playing')!.textContent!.match(/burger (\d+) out of (\d+)/);
    expect(match).not.toBeNull();
    expect(Number(match![1])).toBeGreaterThanOrEqual(1);
    expect(Number(match![2])).toBe(VIDEOS.length);
  });
});
