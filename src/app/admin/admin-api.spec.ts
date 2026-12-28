import { TestBed } from '@angular/core/testing';
import { SupabaseService } from '../supabase.service';
import { AdminApi, ApiError } from './admin-api';

function setup(token: string | null = 'tok') {
  TestBed.configureTestingModule({
    providers: [{ provide: SupabaseService, useValue: { accessToken: () => token } }],
  });
  return TestBed.inject(AdminApi);
}

const json = (status: number, body: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

describe('AdminApi', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('calls /login/api/ with the bearer token and no cookies', async () => {
    const f = vi.fn(async () => json(200, { email: 'a@b.c', admin: true }));
    vi.stubGlobal('fetch', f);
    await expect(setup().me()).resolves.toEqual({ email: 'a@b.c', admin: true });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(new URL(url).pathname).toBe('/login/api/me');
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer tok');
    expect(init.credentials).toBe('omit');
  });

  it("shows the API's own 4xx explanations, capitalised", async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json(409, { error: 'that YouTube video is already in the list' })),
    );
    await expect(setup().addYouTube({ youtube: 'x', visible: true })).rejects.toMatchObject({
      status: 409,
      message: 'That YouTube video is already in the list.',
    });
  });

  it('uses fixed messages for auth problems, server errors and no network', async () => {
    const api = setup();
    const cases: [Response | Error, number, RegExp][] = [
      [json(401, { error: 'x' }), 401, /sign in again/],
      [json(403, { error: 'x' }), 403, /compose run --rm burger-setup/],
      [json(500, { error: 'boom' }), 500, /Something went wrong/],
      [new TypeError('offline'), 0, /Can't reach/],
    ];
    for (const [r, status, text] of cases) {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => (r instanceof Error ? Promise.reject(r) : r.clone())),
      );
      const err = (await api.list().catch((e: unknown) => e)) as ApiError;
      expect(err).toBeInstanceOf(ApiError);
      expect(err.status).toBe(status);
      expect(err.message).toMatch(text);
    }
  });

  it('treats an HTML 200 (the SPA answering) as "no API here"', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response('<html>', { status: 200, headers: { 'content-type': 'text/html' } }),
      ),
    );
    await expect(setup().list()).rejects.toMatchObject({ status: 404 });
  });

  it('encodes ids and lookup URLs', async () => {
    const api = setup();
    const f = vi.fn(async () => json(204, undefined));
    vi.stubGlobal('fetch', f);
    await api.remove('../me');
    expect((f.mock.calls[0] as unknown as [string])[0]).toContain('/login/api/videos/..%2Fme');
    const g = vi.fn(async () => json(200, { id: 'x' }));
    vi.stubGlobal('fetch', g);
    await api.lookup('https://youtu.be/x?t=1&a=b');
    const url = new URL((g.mock.calls[0] as unknown as [string])[0]);
    expect(url.pathname).toBe('/login/api/youtube/lookup');
    expect(url.searchParams.get('url')).toBe('https://youtu.be/x?t=1&a=b');
  });
});
