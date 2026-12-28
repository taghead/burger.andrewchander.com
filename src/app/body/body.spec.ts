import { TestBed } from '@angular/core/testing';
import { Body } from './body';
import { VIDEOS } from '../videos';

describe('Body', () => {
  // These tests are about the player; the commercial breaks have their own below.
  beforeEach(() => {
    localStorage.setItem('burger.ads', 'off');
    localStorage.setItem('burger.pileup', 'off');
    localStorage.setItem('burger.game.v1', JSON.stringify({ stage: 'off' }));
  });
  afterEach(() => {
    localStorage.removeItem('burger.ads');
    localStorage.removeItem('burger.pileup');
    localStorage.removeItem('burger.game.v1');
  });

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

  describe('commercial breaks', () => {
    beforeEach(() => localStorage.setItem('burger.ads', 'on'));
    afterEach(() => vi.useRealTimers());

    it("plays a fake ad in the player's place, then the next clip", async () => {
      const { fixture, el } = await render();
      vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
      const first = el.querySelector('.now-playing .title')?.textContent;
      el.querySelector<HTMLButtonElement>('button.consume')!.click();
      await fixture.whenStable();
      expect(el.querySelector('app-commercial-break .commercial')).not.toBeNull();
      expect(el.querySelector('iframe')).toBeNull();
      expect(el.querySelector('.countdown')?.textContent).toContain('resumes in 5');
      expect(el.querySelector('.countdown .next')?.textContent).toContain('Up next:');
      expect(el.querySelector('.fine')?.textContent).toContain('Not a real company');

      vi.advanceTimersByTime(2000);
      await fixture.whenStable();
      expect(el.querySelector('.countdown')?.textContent).toContain('resumes in 3');

      vi.advanceTimersByTime(3000);
      await fixture.whenStable();
      expect(el.querySelector('app-commercial-break')).toBeNull();
      expect(el.querySelectorAll('iframe').length).toBe(1);
      expect(el.querySelector('.now-playing .title')?.textContent).not.toBe(first);
    });

    it('can be skipped, and a second press during a break goes straight on', async () => {
      const { fixture, el } = await render();
      const button = el.querySelector<HTMLButtonElement>('button.consume')!;
      button.click();
      await fixture.whenStable();
      el.querySelector<HTMLButtonElement>('.skip')!.click();
      await fixture.whenStable();
      expect(el.querySelector('app-commercial-break')).toBeNull();
      expect(el.querySelector('iframe')).not.toBeNull();

      button.click();
      await fixture.whenStable();
      expect(el.querySelector('app-commercial-break')).not.toBeNull();
      button.click();
      await fixture.whenStable();
      expect(el.querySelector('app-commercial-break')).toBeNull();
      expect(el.querySelector('iframe')).not.toBeNull();
    });

    it('is labelled for screen readers, and keeps focus on the button', async () => {
      const { fixture, el } = await render();
      const button = el.querySelector<HTMLButtonElement>('button.consume')!;
      button.focus();
      button.click();
      await fixture.whenStable();
      const region = el.querySelector('.commercial')!;
      expect(region.getAttribute('role')).toBe('region');
      expect(region.getAttribute('aria-label')).toMatch(/^Commercial break: /);
      expect(document.activeElement).toBe(button);
    });
  });

  describe('pile-up', () => {
    beforeEach(() => localStorage.setItem('burger.pileup', 'on'));

    it('keeps the last clip playing in its own window on every press', async () => {
      const { fixture, el } = await render();
      const first = el.querySelector('.now-playing .title')?.textContent;
      const button = el.querySelector<HTMLButtonElement>('button.consume')!;
      button.click();
      await fixture.whenStable();
      const wins = el.querySelectorAll('.pile-window');
      expect(wins.length).toBe(1);
      expect(wins[0]?.querySelector('.title')?.textContent).toBe(first);
      expect(wins[0]?.querySelector('iframe')).not.toBeNull();
      button.click();
      await fixture.whenStable();
      expect(el.querySelectorAll('.pile-window').length).toBe(2);
    });

    it('closes one window, or the whole pile', async () => {
      const { fixture, el } = await render();
      const button = el.querySelector<HTMLButtonElement>('button.consume')!;
      for (let i = 0; i < 3; i++) {
        button.click();
        await fixture.whenStable();
      }
      el.querySelector<HTMLButtonElement>('.pile-window .close')!.click();
      await fixture.whenStable();
      expect(el.querySelectorAll('.pile-window').length).toBe(2);
      el.querySelector<HTMLButtonElement>('button.close-all')!.click();
      await fixture.whenStable();
      expect(el.querySelectorAll('.pile-window').length).toBe(0);
      expect(el.querySelector('button.close-all')).toBeNull();
    });

    it('never keeps more windows than the cap', async () => {
      const { fixture, el } = await render();
      const button = el.querySelector<HTMLButtonElement>('button.consume')!;
      for (let i = 0; i < 12; i++) {
        button.click();
        await fixture.whenStable();
      }
      expect(el.querySelectorAll('.pile-window').length).toBeLessThanOrEqual(6);
    });
  });
});
