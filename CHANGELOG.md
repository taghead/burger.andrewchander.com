# Changelog

## Where this came from

burger.andrewchander.com started on **28 February 2021** as a hand-written Angular learning
project by [taghead](https://github.com/taghead), first hosted as taghead.xyz and
later burger.devourer.xyz. All of v0.1 to v0.16 and the 2023 updates were written by hand.

From **December 2026**, the site was modernised with an AI assistant (Claude, by
Anthropic), working from the original code and taghead's direction. Those commits are
authored as "Claude". The idea, the look and the original code are human-made.

## 2.5.0 — 2026-12-28 (AI-assisted)

**After stage 1000: a 3D detective game**
- When the button game ends (the last chapter, stage 1000), the story carries on as a 3D
  detective game, "The Case of the Endless Shift", in the spirit of RAIN CODE's loop
  (original story and characters): walk a rain-soaked neon street in first person (WASD
  or arrows, drag to look, touch buttons), examine what glows and question Mira, Buddy and
  the Manager to collect clue keys, then follow Ketch into the Mystery Labyrinth: red
  rain, a corridor of doors, Reasoning Duels (strike the lie with the right key), riddles
  that cost stamina when wrong, and a final deduction putting the case in order.
- Raw WebGL2 (wet road reflections, fog, rain, billboards). Without WebGL, or by keyboard
  and screen reader, a list of places plays the same case. Progress is saved; reopen it
  from the side menu. Videos are muted while it's open.
- No rebirth or new-game-plus: the button game simply carries on.

**Hold to spam, 20× points, and a lot more**
- Press and hold the Consume button (mouse, pen or finger) to spam it; a tap is one press.
- Every press is worth 20× (big numbers: K, M, B, T); stages and prices scale by 10×, so
  progress is twice as quick. Older saves are converted automatically.
- Burger tower: a layer stacks beside the button with every press of a combo, and topples
  when it breaks (your tallest is remembered).
- Quests: three at a time (presses, combos, bosses, events, cards, golden burgers, crits,
  FEVER, stages), each paying Bun Bucks and sometimes a card.
- Card packs in the shop (three cards, the last rare or better).
- Confetti and reward sounds, a combo glow around the screen, and friend cards moved to
  the top right (they no longer cover the Shop button).

**More to do past stage 300**
- Stage events on most stages: a boss every 33rd stage (health bar, timer, big payout),
  rush and rhythm challenges, golden rain, double points and mystery boxes.
- Collectible reference cards (common, rare, epic, legendary, and 1-in-50 shiny) from
  stages, events and bosses, with a card book in the shop; duplicates pay Bun Bucks.
- Critical hits (×5, with a shake), FEVER at a 50 combo (×2, a rainbow frame) and an
  announcer for combo milestones (spoken, with sounds on).
- Later stages stay short (they stop growing at 220 points).
- Hold Space to spam the button. Spam clicks no longer skip story lines or pick choices;
  choices sit in the middle of the screen.

**Remix: more genres, and vocals**
- Ten more genres: acid jazz (Persona vibes), heroic adventure (Zelda), dark fantasy
  orchestral (Twilight Princess), monk chant and drums (Halo), lurching alt-metal (System of
  a Down), groove metal (Prong), stuttery hip-hop funk (Missy Elliott), G-funk (Ice Cube),
  big-room EDM with build-ups and drops, and hard trance with hype shouts (Scooter).
  Genre-level only: no melodies or lyrics copied.
- Vocals: hooky words from the clip's title and source details, sung, rapped, shouted or
  chanted by the browser's speech voice in the genre's style; snapshots of local clips that
  sound like speech become vocal chops and stutters.

**Videos, the chrome and the black-and-white look**
- Videos play quieter (45%), drop to 5% as the remix fills up, are muted during story
  chapters, choices and trials, and play faster or slower with the stage's genre and the
  mood (hype speeds them up; the dark acts and a friend gone quiet slow them down).
- As the stages climb the footer (by 33), the navbar (by 66) and the heading (by 99) fade
  away; at 111 the menu button becomes Settings. Credits stay one click away in the menu.
- Black-and-white stages drift between tones (sepia, moonlight, blood red, night vision,
  negative and more).

**A smoother start-up**
- The intro is redrawn at full resolution: smooth tapered ribbons sweep in from the first
  frame, tighten into a spinning ring, a proper burger springs out of the core, then a
  shockwave, sparks and a white flash hand over to the page.
- The page assembles again (the fly-ins had stopped matching the layout): header, title,
  player, button, score panel, scene and footer each arrive in turn.

**Every stage in its reference's art style and music genre**
- Each reference has an art style (3D CG, cel-shaded anime, cartoon, 1930s rubber-hose,
  8-bit pixel, PS1 low-poly, ink brush, black-and-white film, comic halftone, neon
  synthwave, watercolour) and a music genre (house, eurobeat, chiptune, jazz, synthwave,
  metal, choir, lo-fi, ragtime, spaghetti western, horror, taiko, anime rock). Genre-level
  only: no artwork, characters or melodies are copied.
- The WebGL burgers render in the style (cel bands and ink outlines, halftone dots,
  hatching, low-res pixels, PS1 vertex wobble, neon rims…), and the page takes it on
  gently at first: grain and vignette, halftone, scanlines, paper, sepia, colour filters.
- The remix plays in the genre: its drums, bass line, chords, lead, scale, swing and
  tempo, with the sampled clips pitched into key and crushed, filtered, distorted or
  reversed to match. It changes on the next bar when the stage does. The panel shows both.
- Fix: the WebGL stage's shaders failed to link on some GPUs (int precision).

**The site turns into WebGL, friends along the way, anime nods**
- As the stages climb, the site slowly becomes a WebGL 2D/3D hybrid (raw WebGL2, no
  library): the stage's motif as flat 2D sprites from stage 6, then perspective creeps in, a
  synthwave grid floor and horizon (around stage 30), 3D burgers flying through (from about
  stage 50, up to 27), and a tunnel with the player itself tilting into 3D space (stage
  250+; fully 3D by 600). Off with no WebGL2; a still frame with reduced motion; paused
  while the tab is hidden.
- Friends: Pip, Mira, Nori, Ketch, Sesame and Tomas join your crew along the way. Bonds
  grow in threes (3, 33, 111, 333, 666 stages together), five hearts each with a memory.
  With the dark chapters on, some are reassigned to the night shift (an empty spot and a
  note, nothing shown), and you find them again in the last chapters.
- Anime nods: manga speed lines on a hot combo, JoJo's menacing ゴゴゴ by golden burgers and
  "To Be Continued ⟸" after each chapter, eyecatch cards for milestone stages, shoujo
  sparkles for friend moments, a sweat drop when a big combo breaks. Logged once each.

**1000 stages, a class trial and a ritual**
- 1000 short stages: the five hand-made scenes, then 995 generated ones, every stage a new
  reference (about 420: films from the IMDb Top 250, the most-cited best games, the
  MyAnimeList top chart, the reading list), in zodiac decans of three, with a quick stage
  clear, a motif burst, and big banners on milestones. The shop jumps to any stage reached.
- The story goes on (stages 33 to 1000): being a cog in the machine, told through RAIN
  CODE-style mystery labyrinths and Danganronpa-style class trials (shoot the weak point with
  the right truth bullet). An implied ritual gathers in the background in threes. Never
  graphic; only with the dark chapters chosen.
- YouTube clips no longer loop: each plays once and stops until the next press.
- Fix: choosing an answer in a chapter could restart it.

**The look is back (with extras)**
- The 2021 look returns: the dark fast-food doodle wallpaper (redrawn for this site), the
  see-through header and panels, blue-grey with a peach serif "Burger Time?", and the round
  *Consume Another 🍔* button.
- Behind it, a Winamp/Xbox-style visualiser: glowing waves and drifting burgers that pulse
  to the sound of clips played from your server.
- An Xbox-style start-up the first time per session: green ribbons swirl into a burger and
  the page assembles itself. Any key or click skips it.
- A mid-2000s-style video player for local clips: glossy silver bar, red progress, big grey
  play button (no YouTube branding).
- Xbox 360-style blades for the admin dashboard and the side menu: rounded glossy blades,
  opened by a 3-second hover (with a filling glow) or a click; arrow keys too.
- **Burger moments:** about every other *Consume Another* sets off a short scene: exploding
  burgers, a chibi anime girl walking past, dancing burgers, a crescent slash, a horror-game
  magnum, a Kill Bill-style wipe, *Enter the Burger*, a Tarantino chapter card, something
  creepy, or a commercial break. Picked to fit the clip's title and source when they can.
  Preview with `/?moment=…`. Reduced motion gets a still caption.
- **Commercial breaks** between clips: a 5-second fake burger advert from a made-up brand
  (drawn in SVG, picked to fit the clip coming up) with a countdown, *Up next* and *Skip ad*.
  Switch them off in the side menu; preview with `/?ad=…`.
- Anime, manhwa and manga nods, spoiler-free (premise-level only, original art): six new
  moments (Berserk's slab, Evangelion-style hex warnings, a status window, a regression
  rewind, Murim plum blossoms, glowing floor messages) and twelve new commercials themed on
  Berserk, Evangelion, Murim Login, Absolute Regression, Return of the Blossoming Blade,
  Nano Machine, One-Punch Man, Goblin Slayer, GANTZ, Elden Ring, Starting Over as a Tree and
  The Saga of Tanya the Evil. New alarm and rewind sounds.
- Game nods, same rules: Danganronpa-style class trial, Corpse Party-style paper charm and
  Zelda-style item-get moments; commercials for Halo, Zelda, The Elder Scrolls, Danganronpa,
  Corpse Party and Portal.
- **Widgets around the screen:** achievement toasts at burger milestones, Halo-style medals
  for quick presses, Elder Scrolls-style skill-ups, and an original burger mascot with lines
  from games, anime and manhwa. *Mascot & pop-ups* in the side menu turns them off.
- **Mascot meetings:** a cast of six original burger mascots; two of them now and then walk on
  and chat or fight in a short scripted scene (twelve scenes, from Evangelion vs Halo to a
  Danganronpa class trial). Preview with `/?encounter=…`.
- **References in the console:** every moment, commercial, mascot line, meeting and widget
  logs what it nods to.
- **The burger game:** first-visit onboarding (press once, press three times, a short
  skippable story), then score, combos, a high score, golden-burger power-ups and a shop
  (upgrades and button skins, paid in Bun Bucks). *Consume Another* is pinned at the bottom
  centre. Burger moments are no longer cut short by the next press.
- Optional `burger-pot` PO-token helper for YouTube downloads, and a clearer message when
  YouTube blocks the server's IP.
- **Levels and POV scenes:** five levels unlocked by lifetime points (the grill, the drive
  home, the desk at 3 a.m., the dungeon, the cockpit), each with its own scene, press reaction
  and video frames (thought clouds, road signs, desktop windows, system windows, hex panels).
  Level-up banner, XP bar, and a scene picker in the shop.
- **The story:** five visual-novel chapters (typed dialogue, portraits, choices, clues) that
  drift from cheerful into psychological horror, never graphic. The art follows: buns vanish,
  burgers become meat, a factory creeps in, colours drain to monochrome. A content note asks
  before the dark turn (*Keep it light* opts out); *Wake up* brings the burgers back.
- The README is now a short setup guide; the full guide moved to `docs/guide.md`.
- **Remix:** after 30 presses the videos fade down and become music: perpetual sampling of
  local clips into a capped bank (silence skipped, oldest dropped), chopped by a beat
  sequencer that follows the combo. Embeds are turned down via the player API.
- **Pile-up mode:** each press pops the playing clip out into its own window, still playing;
  fast presses pile them on top of each other. Up to six at once (three on a phone).
- Karmatic extras: moments, captions, commercials, mascot lines and meetings remember what
  played recently (per browser) and don't repeat it; clip-themed picks are an occasional
  bonus instead of the usual choice.
- `examples/more-burger-clips.json`: 13 optional extra clips to bulk-import.
- Sounds, all synthesised in the browser: a very quiet ambient murmur with the odd "alien
  voice", and a sound for each moment. On after the first click; off from the side menu.
- "Karmatic" shuffle: every clip plays once before any repeats, a new round never starts
  with the clip that just played, and the order is remembered per browser.
- The credit now reads "Hand-made by taghead back in 2021 · updated with AI assistance in
  2026"; commit and test counts are gone from the docs.

**Clips**
- The 7 dead clips of the original playlist are removed instead of replaced, and the 13
  replacements from 2.0.0 are gone (also from existing libraries, if the seed added them).
  The built-in list is the 5 originals still online. Dead links: docs/dead-links.md.

**Media pipeline (new `worker` container)**
- Uploads accept any common video format and are converted to WebM (VP9 + Opus, up to
  1080p) by ffmpeg; WebM-ready files are copied as they are. They appear once ready.
- **ZIP imports with sidecars:** a `sidecars.json` (or `clip.json` next to `clip.mp4`) fills in
  titles and source details; a sidecar on its own adds YouTube links in bulk. The upload
  form can be pre-filled from a sidecar too. The import report lists anything skipped.
- **YouTube clips are downloaded** (new ones and those already in the library) with yt-dlp
  and served locally; the embed stays as the fallback. `YOUTUBE_DOWNLOAD=false` turns it off.
- The library shows each clip's state (waiting, converting, downloading, failed + why) with
  *Retry*, and refreshes itself while the worker is busy.

**Docker Compose**
- `docker-compose.yml` works on its own: only images, no files from the repo (the
  database set-up moved into the API image's `init` command).
- Services and their containers share one name: `burger-web`, `burger-api`, `burger-worker`,
  `burger-db`, `burger-auth`, `burger-mail`, `burger-init` (and `burger-setup`), so
  `docker compose logs burger-api` and `docker logs burger-api` mean the same container.
- All data lives in `./data/burger/<part>` (`DATA_DIR`), root-only.
- **No ports are published by default**; the file's comments (and the README) say how to
  open them, use a proxy or tunnel, or add HTTPS.
- `EXTRA_SITE_URLS`: serve the site on more than one domain (password-reset links go back to
  whichever one was used).
- Creating the admin is a commented step in the file: `docker compose run --rm burger-setup
  --email …` asks for the password. `setup.sh` is optional (it can open the site on
  localhost for you). `docker-compose.build.yml` builds the images from source.

**Fixed**
- The site container wouldn't start with Supabase settings: Alpine's BusyBox `grep` rejects
  the `{20,2048}` repeat in the key check (fixed by taghead; validation now flags any repeat
  over 255).
- A YouTube title typed while the automatic title lookup was running got overwritten.
- Uploads failed with "Something went wrong" under Docker Compose: the API image declared a
  `VOLUME` for its media folder, so the `init` container set up `media/` in a throwaway
  volume instead of the data folder. The image no longer declares one; the API and worker
  now say at start-up if the media folder isn't writable, and CI checks the owners.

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
- Unit tests for the components, services and helpers.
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
- Unit tests for the player, header and sign-in.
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
