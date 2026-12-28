# Architecture (v2.x)

How the site works today. The 2021 documents in this folder describe the original
hand-built version; this one describes the AI-assisted modernisation (December 2026)
that grew out of it.

## Big picture

```
Browser ──HTTPS──► reverse proxy (TLS) ──► burger: nginx :8080 (uid 101, read-only FS)
   │                                         ├─ /                  static Angular build
   │                                         ├─ /config.json       written at start-up from env vars
   │                                         ├─ /api/videos        ─┐
   │                                         ├─ /uploads/<uuid>.*   │ full stack only
   │                                         ├─ /login/api/…       ─┼─► api (Node, uid 1000) ──► db (PostgreSQL)
   │                                         │                       │   worker (ffmpeg, yt-dlp) ─► db, media/
   │                                         ├─ /login/auth/v1/…   ─┴─► auth (GoTrue) ─────────► db, mailpit
   │                                         └─ /healthz           liveness check
   └──► www.youtube-nocookie.com  (YouTube clips, sandboxed iframe)
```

Three ways to run it:

- **Quick start / GitHub Pages**: static files only. The built-in playlist, no admin area.
- **Full stack** (`docker-compose.yml`): the site plus the video library API, PostgreSQL,
  the auth server and Mailpit. The playlist and admin list live in the database.
- **Full stack with hosted Supabase**: as above, but sign-in goes to a Supabase project.

nginx decides at start-up which of these it is (from env vars) and writes the matching
locations; switched-off services answer 404.

## The app (`src/app`)

| File | What it does |
|---|---|
| `main.ts` | Fetches `/config.json` (preloaded by `index.html`, 4 s timeout), then starts Angular. If start-up fails the page says so; before scripts run, CSS shows "Loading burgers…". |
| `runtime-config.ts` | Validates that config. Anything odd, such as a service-role key, non-https URL or bad characters, turns accounts off instead of failing open. |
| `app.ts` | Layout: header, side menu (`mat-drawer`), player, footer. |
| `app.routes.ts` | `/` the player, `/login` the admin area (lazy-loaded), anything else the player. |
| `clips.ts` | `PlaylistService`: starts with the built-in list and switches to `api/videos` when the API answers. Every clip from the server is re-validated (`parseClip`): only `uploads/<uuid>.<ext>` paths, video types, http(s) source links. |
| `body/` | The player. Each clip gets brand-new player elements (keyed `@for`), so clips never add entries to the browser's Back history; the button stays outside that block so it keeps keyboard focus. Handles an empty or one-clip playlist. |
| `shuffle-bag.ts` | The "karmatic" shuffle: every clip once per round, recent clips kept away from the start of the next round, remembered in localStorage. |
| `effects/` | Burger moments (`pick.ts` chooses one from the clip's words; `effects.ts` plays it) and `sound.service.ts` (synthesised ambience and effect sounds). |
| `visualizer/` | The background visualiser (canvas, audio-reactive for local clips) and the start-up intro. |
| `blades/` | Xbox 360-style blades: an ARIA tab list; 3-second hover or click opens a blade. |
| `body/archived-player.ts` | Uploaded clips. Source YouTube → a YouTube-style frame (own controls, red progress, `k`/`f`/`m`/arrow keys, "Archived copy" note and original link); other sources → the browser's controls. |
| `videos.json` / `videos.ts` | The clip list. IDs are validated against YouTube's 11-character format, and embeds are locked to youtube-nocookie.com. `nextIndex()` never repeats the current clip. |
| `header/` | Title (a link home) and menu button. No sign-in button. |
| `admin/` | The `/login` page: sign in, forgot password, choose a new password, then the dashboard (`admin-dashboard.ts`: add YouTube, upload with progress, library with hide/edit/delete). `admin-api.ts` calls `/login/api/` with the access token. |
| `supabase.service.ts` | Wraps supabase-js v2 (PKCE flow). The SDK is imported only when sign-in is configured. `"same-origin"` in `config.json` means the local auth server at `/login/auth/v1`. Errors map to messages that never reveal whether an account exists. |
| `stale-deploy.ts` | After a redeploy, an open page's old lazy chunks are gone: reload once (never offline, never in a loop). |
| `icon/` | Five Material icons as inline SVG, instead of a 128 kB icon font. |
| `footer/` | Origin note, acknowledgements, licence link. |

Angular 22 with standalone components, signals, zoneless change detection and OnPush
(the default in v22).

### Sign-in and admins

- There is no sign-up. `setup.sh` runs the one-off `burger-setup` container (`api/src/setup-admin.mjs`),
  which creates or updates the user through the auth server's admin API (with a 5-minute
  token signed by the JWT key) and adds the email to the `admins` table.
- New passwords need at least 10 characters and at most 72 bytes (enforced by the auth
  server too).
- Reset emails link to `/login/auth/v1/verify`, which redirects to `/login?code=…`.
  supabase-js exchanges the code, fires `PASSWORD_RECOVERY`, and the page shows "Choose a new
  password". Cancelling signs that recovery session out.

## The worker and init (`api/src/worker.mjs`, `api/src/init.mjs`)

- **init** runs once as root (no network) before everything: creates `DATA_DIR`'s folders with
  their owners, generates the secrets, and writes PostgreSQL's first-start script.
- **worker** uses the `videos.status` column as its queue (`FOR UPDATE SKIP LOCKED`, so several
  can run): ZIP/sidecar imports first, then conversions (`media.mjs`: ffprobe, then copy or
  VP9/Opus), then YouTube downloads (`youtube-dl.mjs`). Temporary failures retry with a growing
  pause; permanent ones (a removed video, a broken file) stop with a message. The API wakes it
  with `NOTIFY`; it also polls.

## The API (`api/`)

Node with two dependencies (`pg`, `busboy`), no framework.

| File | What it does |
|---|---|
| `src/server.mjs` | Routes. Public: `GET /api/health`, `GET /api/videos` (visible clips). Admin (`/login/api/`): `me`, `videos` (list/add YouTube), `youtube/lookup`, `uploads`, `videos/:id` (edit/delete). Migrates and seeds on start, removes unfinished uploads. |
| `src/auth.mjs` | Checks each bearer token with the auth server (`GET /user`, cached 30 s by hash) and requires a confirmed email in `admins`. Works the same with hosted Supabase; the API holds no signing key. |
| `src/upload.mjs` | Streams one file to `.upload-<uuid>`, sniffs the first bytes, stops at the size limit, renames to `<uuid>.<ext>` only on success. |
| `src/validate.mjs` | YouTube link parsing, text/URL/date rules, video sniffing. |
| `migrations/` | SQL, applied once each in a transaction. Constraints repeat the important rules (kinds, file-name pattern, lengths). |

Database roles: `auth_admin` owns schema `auth` (GoTrue), `burger_api` owns schema `burger`;
neither can touch the other's, and `public` is closed to both.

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
- **nginx**: only GET and HEAD, plus writes to `/login/api/` and `/login/auth/v1/` when those
  services run. Per-IP rate and connection limits (stricter for sign-in and the admin API;
  real visitor IPs via `TRUSTED_PROXIES` behind a proxy), tiny request limits except the
  upload route, the auth server's `/admin` blocked, dotfiles hidden, no version banner, two
  fixed workers so it fits the container's memory and process limits.
- **Secrets**: generated on first start by the `secrets` container into a volume. The API
  mounts a separate volume holding only its database password.
- **Uploads**: content-sniffed, size-capped while streaming, random names, served only by an
  exact `uploads/<uuid>.<ext>` pattern with a fixed video type; `media-src 'self'` in the CSP.

## Build and delivery

- `Dockerfile`: Node 24 builds the app (with `npm ci --ignore-scripts`), precompresses
  assets, then copies them into `nginx-unprivileged:alpine`.
- `.github/workflows/ci-cd.yml`:
  1. **test**: validate files (`scripts/validate.mjs`), lint (ESLint, Hadolint,
     ShellCheck, actionlint, Compose), audit, unit + property-based tests, script tests,
     API tests against a PostgreSQL service container, build.
  2. **image**: build both images, run the smoke tests (hardened flags, headers, non-root,
     refuses service keys, 404 for switched-off services) and the browser tests (`e2e/`),
     then start the whole Compose stack, create an admin like `setup.sh` does and run
     `e2e/test_admin.py`. Push multi-arch images to GHCR with SBOMs and signed provenance.
     Failures print container logs and attach screenshots.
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
