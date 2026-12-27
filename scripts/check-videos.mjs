#!/usr/bin/env node
// Checks every clip in src/app/videos.json against YouTube's oEmbed endpoint.
//   200 = embeddable, 401 = embedding disabled, 403 = private, 404 = removed.
// Temporary problems (network errors, 429, 5xx) are retried, then reported as
// inconclusive ("?") without failing, so a blip never raises a false alarm.
// Usage: node scripts/check-videos.mjs   (exit 1 only if a clip is definitely gone)

import { readFile } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';

const ID = /^[A-Za-z0-9_-]{11}$/;
const DEAD = { 401: 'embedding disabled', 403: 'private / blocked', 404: 'removed' };
const ATTEMPTS = 3;

const videos = JSON.parse(
  await readFile(new URL('../src/app/videos.json', import.meta.url), 'utf8'),
);

/** Returns 'ok', a dead-reason string, or { unsure: reason }. */
async function check(id) {
  const url = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(
    `https://www.youtube.com/watch?v=${id}`,
  )}`;
  let last = '';
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
      if (res.ok) return 'ok';
      if (DEAD[res.status]) return DEAD[res.status];
      last = `HTTP ${res.status}`;
    } catch (err) {
      last = err.message;
    }
    if (attempt < ATTEMPTS) await sleep(1000 * 2 ** attempt);
  }
  return { unsure: last };
}

let dead = 0;
let unsure = 0;
for (const { id, title } of videos) {
  if (!ID.test(id)) {
    console.log(`✗ ${id}  invalid id  (${title})`);
    dead++;
    continue;
  }
  const result = await check(id);
  if (result === 'ok') {
    console.log(`✓ ${id}  ${title}`);
  } else if (typeof result === 'string') {
    console.log(`✗ ${id}  ${result}  (${title})`);
    dead++;
  } else {
    console.log(`? ${id}  couldn't check: ${result.unsure}  (${title})`);
    unsure++;
  }
}

console.log(
  `\n${videos.length - dead - unsure}/${videos.length} clips OK` +
    (dead ? `, ${dead} dead` : '') +
    (unsure ? `, ${unsure} couldn't be checked (try again later)` : ''),
);
process.exit(dead ? 1 : 0);
