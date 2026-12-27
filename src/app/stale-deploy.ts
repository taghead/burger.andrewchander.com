/**
 * After a new version is deployed, a page that was opened before it still asks
 * for the old content-hashed chunks, which no longer exist. Reloading once picks
 * up the new version. A sessionStorage flag stops a reload loop if the failure
 * is something else (for example being offline).
 */
const FLAG = 'burger:reloaded-for-stale-chunk';
// Chrome / Edge, Safari and Firefox wordings for a failed import().
const CHUNK_ERROR =
  /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i;

export function isChunkLoadError(err: unknown): boolean {
  return err instanceof Error && CHUNK_ERROR.test(err.message);
}

/** Reloads the page once for a stale-chunk error. Returns true if a reload was started. */
export function reloadOnceForStaleChunk(err: unknown, win: Window = window): boolean {
  // Offline is not a stale deploy, and reloading would swap the page for the
  // browser's offline screen.
  if (!isChunkLoadError(err) || !win.navigator.onLine) return false;
  try {
    if (win.sessionStorage.getItem(FLAG)) return false;
    win.sessionStorage.setItem(FLAG, '1');
  } catch {
    return false; // storage blocked: don't risk a loop
  }
  win.location.reload();
  return true;
}

/** Call once the app is running normally, so a later stale deploy can reload again. */
export function clearStaleChunkFlag(win: Window = window): void {
  try {
    win.sessionStorage.removeItem(FLAG);
  } catch {
    /* ignore */
  }
}
