# Changelog

## Where this came from

burger.andrewchander.com started on **28 February 2021** as a hand-written Angular learning
project by Andrew ([taghead](https://github.com/taghead)), first hosted as taghead.xyz and
later burger.devourer.xyz. All of v0.1 to v0.16 and the 2023 updates were written by hand:
about 140 commits.

From **December 2026**, the site was modernised with an AI assistant (Claude, by
Anthropic), working from the original code and Andrew's direction. Those commits are
authored as "Claude". The idea, the look and the original code are human-made.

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
