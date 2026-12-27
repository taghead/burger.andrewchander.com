import { InjectionToken } from '@angular/core';

/**
 * Configuration loaded at runtime from /config.json.
 *
 * In the Docker image this file is generated at container start from the
 * SUPABASE_URL / SUPABASE_ANON_KEY environment variables, so one image can be
 * deployed anywhere and no keys are baked into the build.
 */
export interface RuntimeConfig {
  /** Supabase project URL, or null when accounts are disabled. */
  supabaseUrl: string | null;
  /** Supabase anon / publishable key (safe to expose to browsers). */
  supabaseAnonKey: string | null;
}

export const RUNTIME_CONFIG = new InjectionToken<RuntimeConfig>('RUNTIME_CONFIG');

export const DISABLED_CONFIG: RuntimeConfig = Object.freeze({
  supabaseUrl: null,
  supabaseAnonKey: null,
});

const KEY_PATTERN = /^[A-Za-z0-9._-]{20,2048}$/;

function isLocalHost(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
}

/** Returns the origin of a safe Supabase URL, or null if it is unusable. */
export function parseSupabaseUrl(value: unknown): string | null {
  if (typeof value !== 'string' || value.length === 0 || value.length > 2048) {
    return null;
  }
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.username || url.password) {
    return null;
  }
  const secure = url.protocol === 'https:';
  const localDev = url.protocol === 'http:' && isLocalHost(url.hostname);
  return secure || localDev ? url.origin : null;
}

/**
 * Decodes a JWT payload without verifying it, only to inspect its role claim.
 * Returns null when there is no readable role claim. A role claim that is
 * present but not a string comes back as '<invalid>', so it is never mistaken
 * for "no role" (found by the property-based tests).
 */
function jwtRole(key: string): string | null {
  const [, payloadPart, ...rest] = key.split('.');
  if (payloadPart === undefined || rest.length !== 1) {
    return null;
  }
  try {
    const json = atob(payloadPart.replace(/-/g, '+').replace(/_/g, '/'));
    const payload: unknown = JSON.parse(json);
    if (payload && typeof payload === 'object' && 'role' in payload) {
      const role = (payload as { role: unknown }).role;
      return typeof role === 'string' ? role : '<invalid>';
    }
  } catch {
    /* not a JWT we can read */
  }
  return null;
}

/** True only for keys that are meant to be public (anon / publishable). */
export function isPublicKey(value: unknown): value is string {
  if (typeof value !== 'string' || !KEY_PATTERN.test(value)) {
    return false;
  }
  if (value.startsWith('sb_secret_')) {
    return false;
  }
  const role = jwtRole(value);
  return role === null || role === 'anon';
}

/**
 * Validates untrusted JSON into a RuntimeConfig. Anything suspicious disables
 * accounts instead of failing open: a service-role key must never reach a browser.
 */
export function parseRuntimeConfig(raw: unknown): RuntimeConfig {
  if (!raw || typeof raw !== 'object') {
    return DISABLED_CONFIG;
  }
  const record = raw as Record<string, unknown>;
  // "same-origin": the self-hosted auth server, served by this site under /login.
  const supabaseUrl =
    record['supabaseUrl'] === 'same-origin'
      ? new URL('login', document.baseURI).href
      : parseSupabaseUrl(record['supabaseUrl']);
  const key = record['supabaseAnonKey'];
  if (!supabaseUrl || !isPublicKey(key)) {
    if (record['supabaseAnonKey']) {
      console.warn('Supabase config rejected; accounts are disabled.');
    }
    return DISABLED_CONFIG;
  }
  return Object.freeze({ supabaseUrl, supabaseAnonKey: key });
}

/** How long to wait for /config.json before starting without accounts. */
const CONFIG_TIMEOUT_MS = 4000;

export async function loadRuntimeConfig(): Promise<RuntimeConfig> {
  try {
    // Matches the <link rel="preload"> in index.html so the browser reuses that
    // response; the server marks it no-cache, so it is still always fresh.
    // Relative to <base href>, so the site also works from a sub-path (GitHub Pages).
    const response = await fetch(new URL('config.json', document.baseURI), {
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(CONFIG_TIMEOUT_MS),
    });
    if (!response.ok) {
      return DISABLED_CONFIG;
    }
    return parseRuntimeConfig(await response.json());
  } catch {
    return DISABLED_CONFIG;
  }
}
