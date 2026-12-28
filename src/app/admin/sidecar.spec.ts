import { SIDECAR_EXAMPLE, readSidecar } from './sidecar';

describe('readSidecar', () => {
  it('reads a sidecars.json, picking the entry for the chosen file', () => {
    const json = JSON.stringify({
      videos: [
        { file: 'a.mp4', title: 'A' },
        {
          file: 'clips/b.mp4',
          title: 'B',
          visible: false,
          source: { platform: 'X', url: 'https://x.com/1', published: '2020-01-02' },
        },
      ],
    });
    const v = readSidecar(json, 'B.MP4');
    expect(v.title).toBe('B');
    expect(v.visible).toBe(false);
    expect(v.source_platform).toBe('twitter');
    expect(v.source_url).toBe('https://x.com/1');
    expect(v.source_published).toBe('2020-01-02');
    expect(readSidecar(json, 'unknown.mp4').title).toBe('A');
  });

  it('reads a single-entry sidecar with flat source_* keys', () => {
    const v = readSidecar(
      '\uFEFF{"title":"T","source_channel":"C","source_published":"yesterday","source_platform":"myspace"}',
    );
    expect(v).toMatchObject({
      title: 'T',
      source_channel: 'C',
      source_published: '',
      source_platform: '',
      visible: null,
    });
  });

  it('refuses unusable files with a readable message', () => {
    expect(() => readSidecar('{nope')).toThrow(/valid JSON/);
    expect(() => readSidecar('[]')).toThrow(/no entries/);
    expect(() => readSidecar('[1, 2]')).toThrow(/no entries/);
  });

  it('accepts its own example', () => {
    expect(readSidecar(SIDECAR_EXAMPLE).source_platform).toBe('youtube');
  });
});
