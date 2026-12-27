# Architecture (v2.x)

How the site works today. The 2021 documents in this folder describe the original
hand-built version; this one describes the AI-assisted modernisation (December 2026)
that grew out of it.

## Big picture

```
Browser ──HTTPS──► reverse proxy (TLS) ──► container: nginx :8080 (uid 101, read-only FS)
   │                                         ├─ /            static Angular build
   │                                         ├─ /config.json written at start-up from env vars
   │                                         └─ /healthz     liveness check
   ├──► www.youtube-nocookie.com  (the clip player, sandboxed iframe)
   └──► <project>.supabase.co     (accounts, only when configured)
```

There is no backend of our own. nginx serves static files, YouTube plays the clips and
Supabase handles accounts.

## The app (`src/app`)

| File | What it does |
|---|---|
| `main.ts` | Fetches `/config.json` (preloaded by `index.html`, 4 s timeout), then starts Angular. If start-up fails the page says so; before scripts run, CSS shows "Loading burgers…". |
| `runtime-config.ts` | Validates that config. Anything odd, such as a service-role key, non-https URL or bad characters, turns accounts off instead of failing open. |
| `app.ts` | Layout: header, side menu (`mat-drawer`), player, footer. |
| `body/` | The player. Each clip gets a brand-new iframe (keyed `@for`), so clips never add entries to the browser's Back history; the button stays outside that block so it keeps keyboard focus. Handles an empty or one-clip playlist. |
| `videos.json` / `videos.ts` | The clip list. IDs are validated against YouTube's 11-character format, and embeds are locked to youtube-nocookie.com. `nextIndex()` never repeats the current clip. |
| `header/` | Title, menu button and the Login / Logout / "Set new password" button. |
| `login-dialog/` | Sign in, sign up, forgot password and choose-new-password. Lazy-loaded through `open-login-dialog.ts`. |
| `supabase.service.ts` | Wraps supabase-js v2 (PKCE flow). The SDK is imported only when accounts are enabled. It maps errors to messages that never reveal whether an account exists. |
| `stale-deploy.ts` | After a redeploy, an open page's old lazy chunks are gone: reload once (never offline, never in a loop). |
| `icon/` | Five Material icons as inline SVG, instead of a 128 kB icon font. |
| `footer/` | Origin note, acknowledgements, licence link. |

Angular 22 with standalone components, signals, zoneless change detection and OnPush
(the default in v22).

### Accounts

- Sign-in accepts any password length, so old accounts keep working. New passwords need at
  least 10 characters and at most 72 bytes; keep this in step with Supabase's own settings.
- Reset emails link back to the site with `?code=…`. supabase-js exchanges the code, fires
  `PASSWORD_RECOVERY`, and the dialog opens in "Choose a new password" mode. Cancelling
  signs that recovery session out.

## Security model

- **CSP**: `default-src 'none'`, and scripts and styles only from this origin or with a
  per-response nonce. nginx swaps `__CSP_NONCE__` in `index.html` for `$request_id`.
  Angular puts the nonce on its own `<style>` tags and on the import map that carries SRI
  hashes for lazy chunks. Trusted Types are enforced. Only youtube-nocookie.com may be
  framed, and the page itself can't be framed.
- **index.html caching**: `Cache-Control: no-cache` and no ETag or Last-Modified, so the
  browser always fetches a fresh page (and nonce) but the back/forward cache still works.
- **Subresource Integrity** on every script and stylesheet, including lazy chunks. A
  tampered file is refused.
- **Container**: non-root, works read-only with all capabilities dropped. The entrypoint
  validates `SUPABASE_*` before anything is served.
- **nginx**: only GET and HEAD, per-IP rate and connection limits (real visitor IPs via
  `TRUSTED_PROXIES` behind a proxy), tiny request limits, dotfiles hidden, no version
  banner, two fixed workers so it fits the container's memory and process limits.

## Build and delivery

- `Dockerfile`: Node 24 builds the app (with `npm ci --ignore-scripts`), precompresses
  assets, then copies them into `nginx-unprivileged:alpine`.
- `.github/workflows/ci-cd.yml`:
  1. **test**: validate files (`scripts/validate.mjs`), lint (ESLint, Hadolint,
     ShellCheck, actionlint), audit, unit + property-based tests, script tests, build.
  2. **image**: build the image, run the smoke tests (hardened flags, headers, non-root,
     refuses service keys) and the browser tests (`e2e/`) against it, then push
     multi-arch images to GHCR with SBOM and signed provenance.
  3. **pages**: build for GitHub Pages (`scripts/build-pages.mjs` adds a hash-based meta
     CSP, `config.json` from repository variables, `404.html`, `CNAME`), test it under
     `e2e/pages_server.py`, which mimics Pages.
  4. **pages-deploy**: publish to GitHub Pages (main only, Pages switched on).
- `.github/workflows/check-videos.yml`: a weekly check that every clip still embeds;
  dead clips open a GitHub issue, temporary errors are retried and never raise an alarm.
- `examples/docker-compose.https.yml`: Caddy with automatic HTTPS in front of the container.
- Dependabot keeps npm, Docker, pip and Actions dependencies current. Actions are pinned
  to commit SHAs.

## Tests

| Command | What |
|---|---|
| `npm test` | Unit tests (Vitest): config validation and loading, shuffling, player (including odd playlists and keyboard focus), header, auth messages, form rules, stale-deploy reloads. `npm run test:coverage` for a report. |
| `npm run lint` | angular-eslint, including template accessibility rules. |
| `python3 e2e/test_site.py` | Browser checks against a running copy: CSP nonce, player, shuffling, Back history, keyboard, menu (also with reduced motion), config preload, no-JS placeholder. |
| `python3 e2e/test_auth.py` | Browser checks of every account path, against `e2e/mock_gotrue.py`. |
| `npm run test:scripts` | Node tests for the Pages build (including every refusal case), the clip checker and validation. |
| `npm run validate` | Playlist schema, no committed settings or secrets (decodes any JWT-looking string), index.html/nginx contracts, version consistency. |
| `python3 e2e/test_pages.py` | Browser checks of the GitHub Pages build served by `e2e/pages_server.py`. |
| `npm run check:videos` | Is every clip still on YouTube and embeddable? |
