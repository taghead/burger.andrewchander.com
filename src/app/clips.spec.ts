import { TestBed } from '@angular/core/testing';
import fc from 'fast-check';
import { PLAYLIST_URL, PlaylistService, parseClip } from './clips';
import { VIDEOS } from './videos';

const UUID = '0b0e7a52-3f1e-4c1a-9a43-6d6c0f9b1a2e';

describe('parseClip', () => {
  it('accepts well-formed YouTube and upload clips', () => {
    expect(parseClip({ id: 'a', kind: 'youtube', youtubeId: 'dQw4w9WgXcQ', title: 'T' })).toEqual({
      id: 'a',
      kind: 'youtube',
      youtubeId: 'dQw4w9WgXcQ',
      title: 'T',
      source: null,
    });
    const up = parseClip({
      id: UUID,
      kind: 'upload',
      src: `uploads/${UUID}.webm`,
      mime: 'video/webm',
      title: 'Lost clip',
      source: {
        platform: 'youtube',
        url: 'https://youtube.com/watch?v=x',
        channel: 'C',
        published: '2019-01-02',
      },
    });
    expect(up?.kind).toBe('upload');
    expect(up?.source).toMatchObject({
      platform: 'youtube',
      channel: 'C',
      published: '2019-01-02',
      notes: null,
    });
  });

  it('refuses paths outside uploads/, odd types and bad ids', () => {
    const base = { id: UUID, kind: 'upload', mime: 'video/mp4', title: 'x' };
    for (const src of [
      '../etc/passwd',
      `media/${UUID}.mp4`,
      `uploads/${UUID}.html`,
      `https://evil.example/${UUID}.mp4`,
      `uploads/x.mp4`,
    ]) {
      expect(parseClip({ ...base, src })).toBeNull();
    }
    expect(parseClip({ ...base, src: `uploads/${UUID}.mp4`, mime: 'text/html' })).toBeNull();
    expect(parseClip({ id: 'a', kind: 'youtube', youtubeId: 'short', title: 'T' })).toBeNull();
    expect(parseClip({ id: 'a', kind: 'youtube', youtubeId: 'dQw4w9WgXcQ', title: '' })).toBeNull();
  });

  it('drops unsafe source links and unknown platforms', () => {
    const clip = parseClip({
      id: 'a',
      kind: 'youtube',
      youtubeId: 'dQw4w9WgXcQ',
      title: 'T',
      source: { platform: 'myspace', url: 'javascript:alert(1)', published: 'yesterday' },
    });
    expect(clip?.source).toMatchObject({ platform: null, url: null, published: null });
  });

  it('never throws, whatever the server sends', () => {
    fc.assert(
      fc.property(fc.anything(), (v) => {
        const c = parseClip(v);
        return c === null || c.kind === 'youtube' || c.kind === 'upload';
      }),
    );
  });
});

describe('PlaylistService', () => {
  afterEach(() => vi.unstubAllGlobals());

  function make(url: string | null) {
    TestBed.configureTestingModule({ providers: [{ provide: PLAYLIST_URL, useValue: url }] });
    return TestBed.inject(PlaylistService);
  }

  const reply = (body: unknown, type = 'application/json', status = 200) =>
    vi.fn(
      async () => new Response(JSON.stringify(body), { status, headers: { 'content-type': type } }),
    );

  it('starts with the built-in list', () => {
    expect(make(null).clips().length).toBe(VIDEOS.length);
  });

  it("switches to the server's list, keeping only valid clips", async () => {
    vi.stubGlobal(
      'fetch',
      reply({
        videos: [
          { id: 'a', kind: 'youtube', youtubeId: 'dQw4w9WgXcQ', title: 'One' },
          { bad: true },
        ],
      }),
    );
    const svc = make('http://x/api/videos');
    await svc.load();
    expect(svc.clips().map((c) => c.title)).toEqual(['One']);
    expect(svc.fromServer()).toBe(true);
  });

  it('keeps the built-in list for an empty list, HTML (static hosting), errors or no network', async () => {
    for (const f of [
      reply({ videos: [] }),
      reply('<html>', 'text/html'),
      reply({ error: 'x' }, 'application/json', 502),
      vi.fn(async () => Promise.reject(new TypeError('offline'))),
    ]) {
      TestBed.resetTestingModule();
      vi.stubGlobal('fetch', f);
      const svc = make('http://x/api/videos');
      await svc.load();
      expect(svc.clips().length).toBe(VIDEOS.length);
      expect(svc.fromServer()).toBe(false);
    }
  });
});

describe('parseClip: local copies of YouTube clips', () => {
  const UUID2 = '1b0e7a52-3f1e-4c1a-9a43-6d6c0f9b1a2e';
  it('keeps a valid local copy and ignores a bad one', () => {
    const ok = parseClip({
      id: 'a',
      kind: 'youtube',
      youtubeId: 'dQw4w9WgXcQ',
      title: 'T',
      src: `uploads/${UUID2}.webm`,
      mime: 'video/webm',
    });
    expect(ok).toMatchObject({ kind: 'youtube', src: `uploads/${UUID2}.webm`, mime: 'video/webm' });
    const bad = parseClip({
      id: 'a',
      kind: 'youtube',
      youtubeId: 'dQw4w9WgXcQ',
      title: 'T',
      src: 'https://evil.example/x.webm',
      mime: 'video/webm',
    });
    expect(bad?.kind).toBe('youtube');
    expect(bad && 'src' in bad ? bad.src : undefined).toBeUndefined();
  });
});
