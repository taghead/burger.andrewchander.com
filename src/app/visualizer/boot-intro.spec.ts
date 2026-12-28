import { introWanted } from './boot-intro';

describe('boot intro', () => {
  afterEach(() => {
    sessionStorage.clear();
    vi.unstubAllGlobals();
  });

  it('plays once per session', () => {
    sessionStorage.clear();
    expect(introWanted()).toBe(true);
    sessionStorage.setItem('burger.intro.seen', '1');
    expect(introWanted()).toBe(false);
  });

  it('never plays with reduced motion', () => {
    sessionStorage.clear();
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce') }));
    expect(introWanted()).toBe(false);
  });
});
