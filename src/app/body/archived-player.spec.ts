import { TestBed } from '@angular/core/testing';
import { UploadClip, YouTubeClip } from '../clips';
import { Visualizer } from '../visualizer/visualizer.service';
import { ArchivedPlayer, LocalClip } from './archived-player';

const SRC = 'uploads/0b0e7a52-3f1e-4c1a-9a43-6d6c0f9b1a2e.webm';
const upload = (
  platform: string | null,
  extra: Partial<NonNullable<UploadClip['source']>> = {},
): UploadClip => ({
  id: '1',
  kind: 'upload',
  src: SRC,
  mime: 'video/webm',
  title: 'Lost borgir',
  source: {
    platform,
    url: null,
    title: null,
    channel: null,
    published: null,
    notes: null,
    ...extra,
  },
});

async function render(c: LocalClip) {
  const listenTo = vi.fn();
  TestBed.configureTestingModule({ providers: [{ provide: Visualizer, useValue: { listenTo } }] });
  const fixture = TestBed.createComponent(ArchivedPlayer);
  fixture.componentRef.setInput('clip', c);
  await fixture.whenStable();
  return { el: fixture.nativeElement as HTMLElement, listenTo };
}

describe('ArchivedPlayer (retro player)', () => {
  it('plays an archived upload, crediting the original', async () => {
    const { el } = await render(
      upload('youtube', {
        channel: 'Burger Archive',
        url: 'https://www.youtube.com/watch?v=AAAAAAAAAAA',
      }),
    );
    expect(el.querySelector('.retro video')?.getAttribute('src')).toBe(SRC);
    expect(el.querySelector('.title-strip .title')?.textContent).toContain('Lost borgir');
    expect(el.querySelector('.title-strip .channel')?.textContent).toContain('Burger Archive');
    expect(el.querySelector('.bar .play')).not.toBeNull();
    expect(el.querySelector('.big-play')).not.toBeNull();
    const note = el.querySelector('.archive-note')!.textContent!;
    expect(note).toContain('Archived copy, originally on YouTube');
    const link = el.querySelector<HTMLAnchorElement>('.archive-note a')!;
    expect(link.textContent).toContain('original link');
    expect(link.rel).toContain('noopener');
    expect(link.target).toBe('_blank');
  });

  it('says when a YouTube clip plays from a copy saved here', async () => {
    const yt: YouTubeClip & { src: string; mime: string } = {
      id: '2',
      kind: 'youtube',
      youtubeId: 'qlCGh33eIFQ',
      title: 'Krabby',
      source: null,
      src: SRC,
      mime: 'video/webm',
    };
    const { el } = await render(yt);
    const note = el.querySelector('.archive-note')!;
    expect(note.textContent).toContain('Playing a copy saved on this server');
    expect(note.querySelector('a')?.getAttribute('href')).toBe(
      'https://www.youtube.com/watch?v=qlCGh33eIFQ',
    );
  });

  it('names other platforms, and shows notes as text', async () => {
    const { el } = await render(upload('tiktok', { notes: '<b>not html</b>' }));
    expect(el.querySelector('.archive-note')?.textContent).toContain('originally on TikTok');
    expect(el.querySelector('.notes')?.textContent).toBe('<b>not html</b>');
    expect(el.querySelector('.notes b')).toBeNull();
  });

  it('hands the video to the visualiser when it plays', async () => {
    const { el, listenTo } = await render(upload(null));
    el.querySelector('video')!.dispatchEvent(new Event('play'));
    expect(listenTo).toHaveBeenCalledWith(el.querySelector('video'));
  });
});
