/**
 * Property-based tests: fast-check generates thousands of random and
 * adversarial inputs per rule and shrinks any failure to a minimal example.
 */
import fc from 'fast-check';
import { FormControl } from '@angular/forms';
import { MAX_PASSWORD_BYTES, maxUtf8Bytes } from './login-dialog/login-dialog';
import { isPublicKey, parseRuntimeConfig, parseSupabaseUrl } from './runtime-config';
import { isChunkLoadError } from './stale-deploy';
import { EMBED_ORIGIN, VIDEO_ID_PATTERN, embedUrl, nextIndex } from './videos';

const RUNS = { numRuns: 2000 };
const b64url = (o: unknown) =>
  btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const jwtWithRole = (role: unknown) =>
  `${b64url({ alg: 'HS256' })}.${b64url({ role })}.sig_sig_sig`;
const videoId = fc.stringMatching(/^[A-Za-z0-9_-]{11}$/);

describe('properties: runtime config', () => {
  it('never throws, whatever JSON arrives', () => {
    fc.assert(
      fc.property(fc.jsonValue(), (value) => {
        const cfg = parseRuntimeConfig(value);
        expect(cfg.supabaseUrl === null).toBe(cfg.supabaseAnonKey === null);
      }),
      RUNS,
    );
  });

  it('only ever enables accounts with an https (or localhost) origin and a public key', () => {
    fc.assert(
      fc.property(fc.string(), fc.string(), (url, key) => {
        const cfg = parseRuntimeConfig({ supabaseUrl: url, supabaseAnonKey: key });
        if (cfg.supabaseUrl) {
          const u = new URL(cfg.supabaseUrl);
          expect(u.origin).toBe(cfg.supabaseUrl);
          expect(
            u.protocol === 'https:' || ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname),
          ).toBe(true);
          expect(cfg.supabaseAnonKey).toMatch(/^[A-Za-z0-9._-]{20,2048}$/);
        }
      }),
      RUNS,
    );
  });

  it('rejects every JWT whose role is anything but "anon"', () => {
    fc.assert(
      fc.property(
        fc.oneof(fc.string(), fc.constant('service_role'), fc.integer(), fc.boolean()),
        (role) => {
          fc.pre(role !== 'anon');
          expect(isPublicKey(jwtWithRole(role))).toBe(false);
        },
      ),
      RUNS,
    );
  });

  it('rejects every sb_secret_ key', () => {
    fc.assert(
      fc.property(fc.stringMatching(/^[A-Za-z0-9_-]{20,60}$/), (rest) => {
        expect(isPublicKey('sb_secret_' + rest)).toBe(false);
      }),
      RUNS,
    );
  });

  it('never accepts a URL with credentials or a non-web scheme', () => {
    fc.assert(
      fc.property(
        fc.webUrl({ withQueryParameters: true, withFragments: true }),
        fc.constantFrom('javascript:', 'data:', 'file:', 'ftp:', 'ws:'),
        (url, scheme) => {
          expect(parseSupabaseUrl(url.replace(/^https?:/, scheme))).toBeNull();
          expect(parseSupabaseUrl(url.replace('://', '://user:pw@'))).toBeNull();
        },
      ),
      RUNS,
    );
  });
});

describe('properties: playlist', () => {
  it('nextIndex stays in range and never repeats the current clip', () => {
    fc.assert(
      fc.property(
        fc
          .integer({ min: 2, max: 500 })
          .chain((n) =>
            fc.tuple(
              fc.constant(n),
              fc.integer({ min: 0, max: n - 1 }),
              fc.double({ min: 0, max: 1, noNaN: true }),
            ),
          ),
        ([count, current, r]) => {
          const next = nextIndex(count, current, () => r);
          expect(Number.isInteger(next)).toBe(true);
          expect(next).toBeGreaterThanOrEqual(0);
          expect(next).toBeLessThan(count);
          expect(next).not.toBe(current);
        },
      ),
      RUNS,
    );
  });

  it('embedUrl only ever points at the privacy-enhanced embed for a valid id', () => {
    fc.assert(
      fc.property(videoId, (id) => {
        const url = new URL(embedUrl(id));
        expect(url.origin).toBe(EMBED_ORIGIN);
        expect(url.pathname).toBe(`/embed/${id}`);
        expect(url.searchParams.get('playlist')).toBe(id);
      }),
      RUNS,
    );
  });

  it('embedUrl refuses anything that is not an 11-character id', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 40 }), (s) => {
        fc.pre(!VIDEO_ID_PATTERN.test(s));
        expect(() => embedUrl(s)).toThrow();
      }),
      RUNS,
    );
  });
});

describe('properties: password limit', () => {
  it('maxUtf8Bytes agrees with TextEncoder for any Unicode string', () => {
    const v = maxUtf8Bytes(MAX_PASSWORD_BYTES);
    fc.assert(
      fc.property(fc.string({ unit: 'grapheme', maxLength: 80 }), (pw) => {
        const tooLong = new TextEncoder().encode(pw).length > MAX_PASSWORD_BYTES;
        expect(v(new FormControl(pw)) !== null).toBe(tooLong);
      }),
      RUNS,
    );
  });
});

describe('properties: stale-deploy detection', () => {
  it('ignores ordinary errors', () => {
    fc.assert(
      fc.property(fc.string(), (msg) => {
        fc.pre(!/dynamically imported module|Importing a module script failed/i.test(msg));
        expect(isChunkLoadError(new Error(msg))).toBe(false);
      }),
      RUNS,
    );
  });
});
