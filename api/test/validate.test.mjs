import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HttpError, bool, isUuid, normaliseEmail, parseYouTubeId, sniffVideo, sourceFields, title } from '../src/validate.mjs';

test('parseYouTubeId understands the usual link shapes', () => {
  const id = 'dQw4w9WgXcQ';
  for (const input of [
    id,
    `https://www.youtube.com/watch?v=${id}`,
    `https://youtube.com/watch?feature=share&v=${id}&t=10`,
    `https://m.youtube.com/watch?v=${id}`,
    `https://youtu.be/${id}?si=abc`,
    `https://www.youtube.com/shorts/${id}`,
    `https://www.youtube.com/embed/${id}`,
    `https://www.youtube-nocookie.com/embed/${id}`,
    `https://www.youtube.com/live/${id}`,
    `  ${id}  `,
  ]) {
    assert.equal(parseYouTubeId(input), id, input);
  }
});

test('parseYouTubeId refuses other sites and malformed ids', () => {
  for (const input of [
    '',
    'dQw4w9WgXc',
    'dQw4w9WgXcQQ',
    'https://evil.example/watch?v=dQw4w9WgXcQ',
    'https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ',
    'javascript:alert(1)',
    'https://www.youtube.com/watch?v=<script>',
    null,
    42,
  ]) {
    assert.equal(parseYouTubeId(input), null, String(input));
  }
});

test('title is required, trimmed and limited', () => {
  assert.equal(title('  Borgir  '), 'Borgir');
  assert.throws(() => title(''), HttpError);
  assert.equal(title('', false), null);
  assert.throws(() => title('x'.repeat(201)), /200/);
  assert.throws(() => title('<b>hi</b>'), HttpError);
  assert.throws(() => title('a\u0000b'), HttpError);
});

test('sourceFields validates links, dates and platforms', () => {
  assert.deepEqual(
    sourceFields({ source_platform: 'youtube', source_url: 'https://www.youtube.com/watch?v=x', source_published: '2019-05-04' }),
    {
      source_platform: 'youtube',
      source_url: 'https://www.youtube.com/watch?v=x',
      source_title: null,
      source_channel: null,
      source_published: '2019-05-04',
      source_notes: null,
    },
  );
  assert.equal(sourceFields({}).source_platform, null);
  assert.throws(() => sourceFields({ source_platform: 'myspace' }), /platform/);
  assert.throws(() => sourceFields({ source_url: 'javascript:alert(1)' }), /link/);
  assert.throws(() => sourceFields({ source_url: 'https://user:pw@example.com/' }), /link/);
  assert.throws(() => sourceFields({ source_published: '2019-02-30' }), /date/);
  assert.throws(() => sourceFields({ source_published: '1999-01-01' }), /date/);
  assert.throws(() => sourceFields({ source_notes: 'x'.repeat(2001) }), HttpError);
});

test('bool accepts form and JSON spellings only', () => {
  assert.equal(bool(true, false), true);
  assert.equal(bool('false', true), false);
  assert.equal(bool('on', false), true);
  assert.equal(bool(undefined, true), true);
  assert.throws(() => bool('maybe', true), HttpError);
});

test('sniffVideo recognises real containers, not file names', () => {
  const mp4 = Buffer.from('0000001866747970697336d000000000', 'hex'); // ....ftypisom
  mp4.write('ftypisom', 4, 'latin1');
  assert.deepEqual(sniffVideo(mp4), { ext: 'mp4', mime: 'video/mp4' });
  const mov = Buffer.alloc(16);
  mov.write('ftypqt  ', 4, 'latin1');
  assert.equal(sniffVideo(mov)?.ext, 'mov');
  const webm = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.from('....B\x82\x84webm', 'latin1')]);
  assert.equal(sniffVideo(webm)?.ext, 'webm');
  assert.equal(sniffVideo(Buffer.concat([Buffer.from('OggS', 'latin1'), Buffer.alloc(24)]))?.ext, 'ogv');
  assert.equal(sniffVideo(Buffer.from('OggS')), null); // too short to tell
  assert.equal(sniffVideo(Buffer.from('<html><script>alert(1)</script>')), null);
  assert.equal(sniffVideo(Buffer.alloc(0)), null);
});

test('isUuid and normaliseEmail', () => {
  assert.equal(isUuid('0b0e7a52-3f1e-4c1a-9a43-6d6c0f9b1a2e'), true);
  assert.equal(isUuid('../../etc/passwd'), false);
  assert.equal(normaliseEmail('  Admin@Example.COM '), 'admin@example.com');
  assert.throws(() => normaliseEmail('not-an-email'));
});
