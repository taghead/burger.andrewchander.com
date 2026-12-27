# Changelog

## Where this came from

burger.andrewchander.com started on **28 February 2021** as a hand-written Angular learning
project by Andrew ([taghead](https://github.com/taghead)), first hosted as taghead.xyz and
later burger.devourer.xyz. All of v0.1 to v0.16 and the 2023 updates were written by hand:
about 140 commits.

From **December 2026**, the site was modernised with an AI assistant (Claude, by
Anthropic), working from the original code and Andrew's direction. Those commits are
authored as "Claude". The idea, the look and the original code are human-made.

## 2.4.2 — 2026-12-27 (AI-assisted)

**CI: failures always say what failed**
- The image job's browser-test step failed with only GitHub's generic "exit code 1"
  and no screenshots, so it stopped before any browser check ran. Two blind spots could
  do that: the wait for the container gave up silently after 20 s, and the site test's
  first server checks could crash without being reported. Both now fail with a clear
  message (and the container's logs).
- Any failing command in the browser-test, full-stack and Pages steps becomes an
  annotation naming the command, and any crash in a test, even before the browser
  starts, is annotated with its error.
- Installing Playwright and Chromium is now its own step, so a download or system-package
  problem is visibly separate from a test failure.

## 2.4.1 — 2026-12-27 (AI-assisted)

**Fixed**
- The GitHub Pages browser tests could fail on CI: right after "Sign out" the test read the
  page heading once, sometimes before the page had re-rendered, and saw the old card's
  "Admin". The site was fine; the tests now wait for the expected text everywhere they
  check something that changes after a click.
- Failed browser checks now show up in the GitHub run summary with their reason, instead
  of a bare "Error:" (the details used to be only in the expanded step log).
- `E2E_CPU_THROTTLE=4` slows the test browser down 4x to shake out timing problems like
  this one; every browser suite passes with it.

## 2.4.0 — 2026-12-27 (AI-assisted)

**Admin area at `/login`**
- A self-hosted admin area: add YouTube videos by link (title and channel fill in by
  themselves), upload videos that are no longer online with optional source details
  (platform, original link, title, channel, date, notes), and hide, edit or delete clips.
- Uploads whose source was YouTube play in a YouTube-style player (title bar, channel,
  red progress bar, keyboard shortcuts) marked "Archived copy, originally on YouTube" with a
  link to the original. Other uploads use a plain player with the same note. No YouTube
  branding is used.
- Everything sign-in related lives under `/login` (the page, the auth server at
  `/login/auth/v1`, the admin API at `/login/api`), so that one path can be put behind
  Cloudflare Zero Trust or another SSO proxy. The public Login button and sign-up are gone.

**Self-hosted backend in Docker Compose**
- `docker-compose.yml` is now the full stack: the site, a small Node API (`api/`),
  PostgreSQL, Supabase's open-source auth server (GoTrue) and Mailpit for reset emails. It's
  used whenever `SUPABASE_URL` isn't set; with it set, sign-in goes to that project instead.
- `setup.sh` starts the stack, waits for it to be healthy and creates or updates an admin
  (password typed hidden and passed on stdin). It also lists and removes admins.
- `docker-compose.quickstart.yml`: just the site in one container.
- `examples/docker-compose.https.yml` now layers Caddy over the full stack.
- A second image, `ghcr.io/taghead/burger.andrewchander.com/api`, is built, tested and
  published by CI alongside the site.

**Security**
- Secrets (database passwords, JWT signing key) are random, generated on first start into a
  volume. The API gets only its own database password, in a separate volume; only the auth
  server and the one-off `setup` container see the signing key.
- Separate least-privilege database roles for the auth server and the API.
- Uploads are identified by their contents, capped while streaming, stored under random
  names, served only by an exact UUID pattern with a video type, and cleaned up on failure
  or restart.
- nginx allows writes only to the two `/login` services, with tighter rate limits there,
  blocks the auth server's admin endpoints, and returns 404 (not the app) for switched-off
  services.

**Fixed along the way**
- Dates from PostgreSQL came back a day early in some timezones (found by running the API
  tests in three timezones).
- Uploads were first planned under `/media/`, which is where Angular puts its fonts (found
  by the browser walkthrough); they're served from `/uploads/` instead.
- Password-reset links skipped the `/login/auth/v1` prefix (found by the end-to-end reset
  test through Mailpit).

**Tests and CI**
- API tests: unit tests for all validation, and integration tests against a real
  PostgreSQL (auth rules, uploads, size limits, fake files, edits, deletes).
- `e2e/test_admin.py` runs against the full Compose stack in CI: sign-in, YouTube add,
  upload, playback in the YouTube-style player, edit/hide/delete, accessibility, and a real
  password reset through Mailpit. `test_auth.py` was rewritten for `/login`.
- Easier-to-debug CI failures: container logs are printed when a browser test fails, and
  screenshots of every open page are attached to the run.
- `npm run validate` also checks the API, upload and Compose security wiring.

## 2.3.0 — 2026-12-27 (AI-assisted)

**CI/CD**
- One GitHub Actions pipeline, **CI/CD** (`ci-cd.yml`): test → Docker image to GHCR, and
  test → GitHub Pages build → deploy. All free for public repos. Deploys happen only from
  `main` and only after every test passes. If Pages is off, the run shows a notice instead
  of failing.
- `scripts/build-pages.mjs` turns the build into a GitHub Pages site: a hash-based `<meta>`
  CSP (Pages can't send headers), `config.json` from repository variables (validated the
  same way the container does, so service keys are refused), `404.html` for deep links,
  and an optional custom domain.
- The site now works from a sub-path (`/burger.andrewchander.com/` on Pages): config and
  sign-in redirects follow `<base href>`.

**Testing and validation**
- Property-based tests (fast-check, about 20,000 generated cases per run) for config
  parsing, key checks, URL handling, shuffling, embed URLs, the password byte limit and
  stale-deploy detection. On the first run they found a bug: the browser accepted a JWT
  whose `role` claim wasn't a string. Fixed, with a regression test.
- `npm run validate`: playlist schema, no committed settings, a scan for secrets that
  decodes any JWT-like string, index.html/nginx contracts, and version consistency.
- `npm run test:scripts`: Node tests for the Pages build (including 8 refusal cases), the
  clip checker and validation.
- `e2e/test_pages.py` + `e2e/pages_server.py`: browser tests of the Pages build, served
  the way GitHub Pages serves it.
- The validator found Supabase's shared local-demo keys in the 2021 technical doc
  (output of the old local emulator, not a real project's keys). Redacted.

## 2.2.1 — 2026-12-27 (AI-assisted)

**Fixed**
- The first GitHub Actions run built and smoke-tested the image, but the browser tests
  then failed, so nothing was published (`docker compose up` gave "manifest unknown").
  On GitHub's runners YouTube really loads, and the error check counted the YouTube
  player's own console messages. The tests now use a stand-in for YouTube, so every run
  is the same, and only count errors from the site itself. The stand-in deliberately
  logs an error to prove that.
- `docker compose up` in a checkout now builds the image locally if it can't be pulled.
- Dependabot no longer proposes TypeScript upgrades that Angular doesn't support yet.

## 2.2.0 — 2026-12-27 (AI-assisted)

Third review pass: robustness, deployment and test depth.

**Fixed**
- nginx started one worker per *host* CPU, which on a large server could exceed the
  container's 128 MB / 100-process limits. Now two workers (measured: ~8,000 page
  requests a second at ~21 MB).
- The player would crash on an empty clip list. It now shows a message, and hides
  "Consume another" when there's only one clip.
- The `/config.json` preload from 2.1.0 had never actually been added. It is now, and
  the browser suite verifies Chrome uses it.

**More robust**
- After a redeploy, a page that was already open reloads once to pick up the new
  version, instead of the Login button silently doing nothing. It never reloads while
  offline or in a loop.
- If the app can't start, the page says so. Before the scripts run (or if they can't
  load), it shows "Loading burgers…".
- Stricter TypeScript (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`,
  unused-code checks).

**Deployment**
- `TRUSTED_PROXIES`: behind a reverse proxy, rate limits and logs use each visitor's
  real IP. Spoofed `X-Forwarded-For` headers are ignored otherwise (load-tested both
  ways).
- `examples/docker-compose.https.yml`: Caddy with automatic HTTPS.
- CI never cancels an image publish part-way.
- The weekly clip check opens a GitHub issue for dead clips, and retries temporary
  errors instead of raising false alarms.
- Link-preview (Open Graph) metadata and theme colour.
- The top bar is now a proper `<header>` landmark for screen readers.

**Tested**
- 42 unit tests (about 91% of lines).
- 27 site checks, including reduced motion, the no-JS placeholder, the config preload
  and axe-core accessibility audits of the page, menu and sign-in dialog (all zero
  violations), plus 23 account checks.
- Simulated redeploy, load and rate-limit tests.

## 2.1.0 — 2026-12-27 (AI-assisted)

Second review pass: bug fixes, tests and speed.

**Fixed**
- The first clip on page load could never be the last clip in the list.
- Every clip change added an entry to the browser's Back history (20 clips meant 20 Back
  presses to leave the site).
- Sign-in demanded the 10-character minimum meant only for new passwords, locking out
  accounts created under the older 6-character rule.
- The security policy blocked Angular's integrity map for lazy-loaded code, so those files
  loaded without their integrity check.
- Network failures, rate limits, unconfirmed emails, closed sign-ups and reused passwords
  all showed "Invalid email or password". Each now gets an honest message that still never
  reveals whether an account exists.
- Password recovery couldn't be resumed or cancelled after closing the dialog.
- The footer linked to the old taghead.xyz repository.
- The app could hang forever if `/config.json` never answered (now 4 s timeout).
- Password length is now limited by bytes, which is what Supabase enforces.
- The footer now sits at the bottom of tall screens.

**Faster**
- The Supabase SDK (233 kB) and the sign-in dialog (183 kB) load only when needed.
- Five inline SVG icons replace a 128 kB icon font.
- Latin-only fonts: global CSS 22.5 kB → 8 kB.
- Assets are precompressed at build time.
- The back/forward cache now works.
- Lighthouse (mobile): 96 performance, 100 accessibility, 100 best practices, 100 SEO.

**Tested**
- 26 unit tests.
- 21 browser checks of the site and 23 of every sign-in path, run in CI against the real
  container with a fake Supabase.
- ESLint (with accessibility rules), Hadolint, ShellCheck and actionlint on every push.

**Docs**
- Origin note in the README, the footer and this changelog.
- The 2021 docs are labelled as historical.
- New [docs/architecture.md](docs/architecture.md) describes how things work today.

## 2.0.0 — 2026-12-08 (AI-assisted)

- Angular 11 → 22, supabase-js v1 → v2. The hand-written components were ported to
  standalone components with signals.
- The development-server Docker image is replaced by a hardened, non-root nginx image
  published to GHCR, plus a Compose example.
- Strict Content Security Policy with per-response nonces, plus security headers and rate
  limits.
- Supabase settings are read at runtime. The container refuses to start with service keys.
- Refreshed burger clips (7 of 12 were dead). A weekly check now flags dead clips.

## 2023 (hand-made)

- Docker support, Supabase dependencies and player size tweaks.

## v0.1 – v0.16, 2021 (hand-made)

- The original site: random burger clips, a side menu, Supabase sign-in, and GitHub
  Actions builds.
