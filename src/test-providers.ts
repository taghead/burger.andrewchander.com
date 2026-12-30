import { Provider } from '@angular/core';
import { PLAYLIST_URL } from './app/clips';

/**
 * Providers for every unit test: keep the playlist hermetic (built-in list only),
 * so a server running on the test page's origin can't change results.
 * Specs that test loading from the API provide their own PLAYLIST_URL.
 */
const testProviders: Provider[] = [{ provide: PLAYLIST_URL, useValue: null }];
export default testProviders;

// Every test starts with clean storage, so one spec's saved game can't leak into the next.
if (typeof beforeEach === 'function')
  beforeEach(() => {
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch {
      /* no storage */
    }
  });
