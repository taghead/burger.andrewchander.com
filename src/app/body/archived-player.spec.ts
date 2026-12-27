import { TestBed } from '@angular/core/testing';
import { UploadClip } from '../clips';
import { ArchivedPlayer } from './archived-player';

const clip = (
  platform: string | null,
  extra: Partial<UploadClip['source'] & object> = {},
): UploadClip => ({
  id: '1',
  kind: 'upload',
  src: 'uploads/0b0e7a52-3f1e-4c1a-9a43-6d6c0f9b1a2e.mp4',
  mime: 'video/mp4',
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

async function render(c: UploadClip) {
  const fixture = TestBed.createComponent(ArchivedPlayer);
  fixture.componentRef.setInput('clip', c);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

describe('ArchivedPlayer', () => {
  it('uses the YouTube-style frame for clips that came from YouTube', async () => {
    const el = await render(
      clip('youtube', {
        channel: 'Burger Archive',
        url: 'https://www.youtube.com/watch?v=AAAAAAAAAAA',
      }),
    );
    expect(el.querySelector('.ytp video')?.getAttribute('src')).toContain('uploads/');
    expect(el.querySelector('.ytp-title')?.textContent).toContain('Lost borgir');
    expect(el.querySelector('.ytp-channel')?.textContent).toContain('Burger Archive');
    expect(el.querySelector('.ytp-avatar')?.textContent?.trim()).toBe('B');
    expect(el.querySelector('.ytp-archived')).not.toBeNull();
    expect(el.querySelector('.archive-note')?.textContent).toContain('originally on YouTube');
    const link = el.querySelector<HTMLAnchorElement>('.archive-note a')!;
    expect(link.rel).toContain('noopener');
    expect(link.target).toBe('_blank');
  });

  it('uses plain browser controls for other sources', async () => {
    const el = await render(clip('tiktok'));
    expect(el.querySelector('.ytp')).toBeNull();
    expect(el.querySelector('.plain video')?.hasAttribute('controls')).toBe(true);
    expect(el.querySelector('.archive-note')?.textContent).toContain('originally on TikTok');
  });

  it('says only "Archived copy" without a source, and shows notes as text', async () => {
    const el = await render({ ...clip(null, { notes: '<b>not html</b>' }) });
    expect(el.querySelector('.archive-note')?.textContent).toContain('Archived copy');
    expect(el.querySelector('.notes')?.textContent).toBe('<b>not html</b>');
    expect(el.querySelector('.notes b')).toBeNull();
  });
});
