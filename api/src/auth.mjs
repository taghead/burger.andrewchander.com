import { createHash } from 'node:crypto';
import { HttpError } from './validate.mjs';

/**
 * Checks bearer tokens by asking the auth server who they belong to (GET /user).
 * Works the same for the local auth server and hosted Supabase, and needs no
 * shared secret in the API. Results are cached briefly per token.
 */
export function createAuth({ authUrl, authApiKey, pool, fetchImpl = fetch, ttlMs = 30_000 }) {
  const cache = new Map();

  async function userFor(token) {
    const key = createHash('sha256').update(token).digest('hex');
    const hit = cache.get(key);
    if (hit && hit.until > Date.now()) return hit.user;
    const headers = { Authorization: `Bearer ${token}`, Accept: 'application/json' };
    if (authApiKey) headers.apikey = authApiKey;
    let res;
    try {
      res = await fetchImpl(`${authUrl}/user`, { headers, signal: AbortSignal.timeout(5000) });
    } catch {
      throw new HttpError(503, 'the sign-in server is unreachable');
    }
    if (res.status === 401 || res.status === 403) throw new HttpError(401, 'your session has expired; sign in again');
    if (!res.ok) throw new HttpError(503, 'the sign-in server returned an error');
    const user = await res.json();
    if (cache.size > 500) cache.clear();
    cache.set(key, { user, until: Date.now() + ttlMs });
    return user;
  }

  /** Resolves the request's admin, or throws 401/403. */
  async function requireAdmin(req) {
    if (!authUrl) throw new HttpError(503, 'admin sign-in is not configured on this server');
    const header = req.headers.authorization ?? '';
    const m = header.match(/^Bearer ([A-Za-z0-9._-]{20,4096})$/);
    if (!m) throw new HttpError(401, 'sign in first');
    const user = await userFor(m[1]);
    const email = typeof user?.email === 'string' ? user.email.toLowerCase() : '';
    if (!email || !user.email_confirmed_at) throw new HttpError(403, 'this account is not an admin');
    const { rows } = await pool.query('SELECT user_id FROM admins WHERE email = $1', [email]);
    const row = rows[0];
    if (!row || (row.user_id && row.user_id !== user.id)) throw new HttpError(403, 'this account is not an admin');
    return { id: user.id, email };
  }

  return { requireAdmin, clear: () => cache.clear() };
}
