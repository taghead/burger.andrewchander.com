import {
  DISABLED_CONFIG,
  isPublicKey,
  parseRuntimeConfig,
  parseSupabaseUrl,
} from './runtime-config';

function fakeJwt(payload: object): string {
  const b64 = (o: object) =>
    btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(payload)}.signaturesignature`;
}

describe('parseSupabaseUrl', () => {
  it('accepts https origins and strips paths', () => {
    expect(parseSupabaseUrl('https://abc.supabase.co/')).toBe('https://abc.supabase.co');
    expect(parseSupabaseUrl('https://abc.supabase.co/rest/v1')).toBe('https://abc.supabase.co');
  });

  it('allows plain http only for localhost', () => {
    expect(parseSupabaseUrl('http://localhost:54321')).toBe('http://localhost:54321');
    expect(parseSupabaseUrl('http://example.com')).toBeNull();
  });

  it('rejects dangerous or malformed values', () => {
    expect(parseSupabaseUrl('javascript:alert(1)')).toBeNull();
    expect(parseSupabaseUrl('https://user:pass@abc.supabase.co')).toBeNull();
    expect(parseSupabaseUrl('not a url')).toBeNull();
    expect(parseSupabaseUrl(42)).toBeNull();
    expect(parseSupabaseUrl('')).toBeNull();
  });
});

describe('isPublicKey', () => {
  it('accepts anon JWTs and publishable keys', () => {
    expect(isPublicKey(fakeJwt({ role: 'anon' }))).toBe(true);
    expect(isPublicKey('sb_publishable_abcdefghijklmnopqrstuvwxyz')).toBe(true);
  });

  it('rejects JWTs whose role claim is not a string (regression)', () => {
    expect(isPublicKey(fakeJwt({ role: false }))).toBe(false);
    expect(isPublicKey(fakeJwt({ role: 0 }))).toBe(false);
    expect(isPublicKey(fakeJwt({ role: ['anon'] }))).toBe(false);
  });

  it('rejects service-role and secret keys', () => {
    expect(isPublicKey(fakeJwt({ role: 'service_role' }))).toBe(false);
    expect(isPublicKey('sb_secret_abcdefghijklmnopqrstuvwxyz')).toBe(false);
  });

  it('rejects odd characters', () => {
    expect(isPublicKey('abc"def<script>aaaaaaaaaaaaaaaa')).toBe(false);
    expect(isPublicKey('short')).toBe(false);
  });
});

describe('parseRuntimeConfig', () => {
  it('disables accounts when anything is missing or unsafe', () => {
    expect(parseRuntimeConfig(null)).toEqual(DISABLED_CONFIG);
    expect(parseRuntimeConfig({ supabaseUrl: '', supabaseAnonKey: '' })).toEqual(DISABLED_CONFIG);
    expect(
      parseRuntimeConfig({
        supabaseUrl: 'https://a.supabase.co',
        supabaseAnonKey: fakeJwt({ role: 'service_role' }),
      }),
    ).toEqual(DISABLED_CONFIG);
  });

  it('returns a normalised config when valid', () => {
    const key = fakeJwt({ role: 'anon' });
    expect(
      parseRuntimeConfig({ supabaseUrl: 'https://a.supabase.co/', supabaseAnonKey: key }),
    ).toEqual({
      supabaseUrl: 'https://a.supabase.co',
      supabaseAnonKey: key,
    });
  });
});
