import { TestBed } from '@angular/core/testing';
import { VIDEO_LIST } from '../videos';
import { Body } from './body';

async function render(videos: { id: string; title: string }[]) {
  TestBed.configureTestingModule({ providers: [{ provide: VIDEO_LIST, useValue: videos }] });
  const fixture = TestBed.createComponent(Body);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

describe('Body with unusual playlists', () => {
  it('shows a friendly message instead of crashing when there are no clips', async () => {
    const el = await render([]);
    expect(el.querySelector('iframe')).toBeNull();
    expect(el.querySelector('button.consume')).toBeNull();
    expect(el.textContent).toContain('no clips are configured');
  });

  it('plays a single clip without offering "Consume another"', async () => {
    const el = await render([{ id: 'toZW65rksYY', title: 'borgir' }]);
    expect(el.querySelectorAll('iframe').length).toBe(1);
    expect(el.querySelector('button.consume')).toBeNull();
    expect(el.textContent).toContain('burger 1 out of 1');
  });
});
