import { DISABLED_CONFIG, loadRuntimeConfig } from './runtime-config';

function respond(body: unknown, ok = true) {
  return vi.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok,
    json: async () => body,
  } as Response);
}

describe('loadRuntimeConfig', () => {
  afterEach(() => vi.restoreAllMocks());

  it('reads a valid config', async () => {
    const key = 'sb_publishable_abcdefghijklmnopqrstuvwxyz';
    const spy = respond({ supabaseUrl: 'https://x.supabase.co', supabaseAnonKey: key });
    expect(await loadRuntimeConfig()).toEqual({
      supabaseUrl: 'https://x.supabase.co',
      supabaseAnonKey: key,
    });
    const [url, init] = spy.mock.calls[0]!;
    expect(String(url)).toBe(new URL('config.json', document.baseURI).href);
    expect(init?.credentials).toBe('same-origin');
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it('turns accounts off on HTTP errors, bad JSON or network failures', async () => {
    respond({}, false);
    expect(await loadRuntimeConfig()).toEqual(DISABLED_CONFIG);
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => {
        throw new SyntaxError('bad');
      },
    } as unknown as Response);
    expect(await loadRuntimeConfig()).toEqual(DISABLED_CONFIG);
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('offline'));
    expect(await loadRuntimeConfig()).toEqual(DISABLED_CONFIG);
  });
});
