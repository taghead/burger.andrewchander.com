import { clearStaleChunkFlag, isChunkLoadError, reloadOnceForStaleChunk } from './stale-deploy';

function fakeWindow(online = true) {
  const store = new Map<string, string>();
  const reload = vi.fn();
  const win = {
    navigator: { onLine: online },
    location: { reload },
    sessionStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    },
  } as unknown as Window;
  return { win, reload };
}

const chromeError = new TypeError(
  'Failed to fetch dynamically imported module: https://x/chunk-ABCDEFGH.js',
);

describe('stale deploy handling', () => {
  it('recognises chunk-load errors from all major browsers', () => {
    expect(isChunkLoadError(chromeError)).toBe(true);
    expect(isChunkLoadError(new TypeError('Importing a module script failed.'))).toBe(true);
    expect(isChunkLoadError(new TypeError('error loading dynamically imported module: x'))).toBe(
      true,
    );
    expect(isChunkLoadError(new TypeError('Failed to fetch'))).toBe(false);
    expect(isChunkLoadError('nope')).toBe(false);
  });

  it('reloads only once until the flag is cleared', () => {
    const { win, reload } = fakeWindow();
    expect(reloadOnceForStaleChunk(chromeError, win)).toBe(true);
    expect(reloadOnceForStaleChunk(chromeError, win)).toBe(false);
    expect(reload).toHaveBeenCalledOnce();
    clearStaleChunkFlag(win);
    expect(reloadOnceForStaleChunk(chromeError, win)).toBe(true);
  });

  it('never reloads while offline or for other errors', () => {
    const offline = fakeWindow(false);
    expect(reloadOnceForStaleChunk(chromeError, offline.win)).toBe(false);
    const online = fakeWindow();
    expect(reloadOnceForStaleChunk(new Error('boom'), online.win)).toBe(false);
    expect(offline.reload).not.toHaveBeenCalled();
    expect(online.reload).not.toHaveBeenCalled();
  });
});
