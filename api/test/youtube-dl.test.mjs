import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ytdlpArgs } from '../src/youtube-dl.mjs';

test('yt-dlp gets cookies and a PO-token server only when configured', () => {
  const plain = ytdlpArgs('aaaaaaaaaaa', '/tmp', 'yt-x', { maxBytes: 1000 });
  assert.ok(!plain.includes('--cookies'));
  assert.ok(!plain.includes('--extractor-args'));
  assert.equal(plain.at(-1), 'https://www.youtube.com/watch?v=aaaaaaaaaaa');

  const both = ytdlpArgs('aaaaaaaaaaa', '/tmp', 'yt-x', {
    maxBytes: 1000,
    cookiesFile: '/secrets/youtube-cookies.txt',
    potUrl: 'http://burger-pot:4416/',
  });
  assert.equal(both[both.indexOf('--cookies') + 1], '/secrets/youtube-cookies.txt');
  assert.equal(both[both.indexOf('--extractor-args') + 1], 'youtubepot-bgutilhttp:base_url=http://burger-pot:4416');
});

test('a malformed PO-token address is ignored, not passed to yt-dlp', () => {
  for (const potUrl of ['burger-pot:4416', 'http://x/;rm -rf /', 'file:///etc/passwd', 'http://a b']) {
    assert.ok(!ytdlpArgs('aaaaaaaaaaa', '/tmp', 'yt-x', { maxBytes: 1, potUrl }).includes('--extractor-args'), potUrl);
  }
});
