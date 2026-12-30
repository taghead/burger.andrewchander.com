> The full guide: everything the site does and every setting. The short version is the [README](../README.md).

# <p align="center"> :hamburger: burger.andrewchander.com :hamburger: </p>

<p align="center"><img src="docs/img/previews/v0.15/v0.15_Desktop.gif" alt="v0.15 preview"></p>

Press the button, consume a random burger clip. That's it. That's the site.

## About this project: hand-made, then AI-updated

This site was **originally made by hand** by [taghead](https://github.com/taghead),
starting in February 2021 as an Angular learning project (first taghead.xyz, then
burger.devourer.xyz). Everything up to 2023 was written manually.

In **December 2026** it was brought up to date **with the help of an AI assistant**
(Claude, by Anthropic). That meant upgrading Angular 11 to 22, hardening security,
containerising it, fixing bugs, adding tests, an admin area with uploads and imports, and bringing back the original look with some extra fun. The idea, design and
original code are human-made; the AI work is in commits authored as "Claude". See
[CHANGELOG.md](../CHANGELOG.md) for exactly what changed. The 2021 docs in [docs/](./) are
kept as historical records.

**Stack:** Angular 22 (standalone, zoneless, signals) · Angular Material · hardened nginx in a non-root container · optional self-hosted admin area: Node API, media worker (ffmpeg, yt-dlp), PostgreSQL and Supabase's open-source auth server (or a hosted [Supabase](https://supabase.com) project).

## What's in it

- **The site:** press the round button, consume a random burger clip. Dark fast-food doodle
  wallpaper with a Winamp/Xbox-style visualiser behind it (it pulses to clips played from
  your server), an Xbox-style start-up the first time per session, and a mid-2000s-style
  video player. The shuffle is "karmatic": every clip plays once before any repeats.
- **Burger moments:** about every other press of *Consume Another* sets something off:
  exploding burgers, a chibi anime girl walking past with a burger, dancing burgers, a
  crescent "Getsuga… Bunsho!" slash, a horror-game magnum, a Kill Bill-style wipe, *Enter the
  Burger*, a Tarantino chapter card, something creepy under the bun, or a commercial break.
  And some anime, manhwa and manga nods: a slab of iron far too big to be called a spatula
  (Berserk), hex-grid warnings for *Pattern Burger* (Evangelion), a status-window hidden
  quest, a regression rewind, plum blossoms and sword qi (Murim), glowing floor messages
  ("try bun, but hole"), a class trial ("No, that's a burger!"), a paper charm torn in two
  in a dark school hallway, and a burger raised overhead in an item-get. They're picked to
  fit the clip's title and source details when they can. Preview one with `/?moment=trial`
  (explode, anime, dance, tensho, magnum, bride, dragon, chapter, creep, commercial, berserk,
  eva, status, regress, murim, messages, trial, charm, itemget). With "reduce motion" on,
  you get a still caption instead.
- **Widgets around the screen:** Xbox-style achievements as your burger count grows,
  Halo-style medals for quick presses (*Double Bite*, *Triple Bite*, *Overbite*…), Elder
  Scrolls-style skill-ups ("Grilling increased to 16"), and an original burger mascot in the
  corner who now and then drops a line from games, anime and manhwa (tap it for another).
  Now and then two of the cast (a knight, a big-sword burger, a visor burger, a ghost, a
  hooded mage and the buddy) walk on and chat or fight: Evangelion meets Halo, Goblin Slayer
  squares up to Berserk, a Danganronpa class trial, the Corpse Party charm, a Murim duel,
  One-Punch Man in one press… Preview one with `/?encounter=class-trial`; the scripts are in
  [`src/app/hud/encounters.ts`](../src/app/hud/encounters.ts).
  Switch them off with *mascot & pop-ups* in the side menu.
- **What's that a reference to?** Open the browser console: every moment, commercial,
  mascot line, meeting and widget is logged as it appears, with the work it nods to.
- **The burger game:** the first visit asks you to press the button, then press it three
  times, then plays a short (skippable) story. After that, spam *Consume Another*: presses
  score points, fast presses build a combo (up to ×6), and your best run is the high score.
  Points are also Bun Bucks for the shop: upgrades (Bigger Spatula, Grill Assistant, Combo
  Sauce, Cheese Magnet) and button skins. Catch golden burgers for power-ups (Frenzy ×3,
  Sauce Rush, Jackpot). While spamming, the clip changes at most every ~1.2 s and there are no
  commercial breaks. The button is pinned at the bottom centre so it never moves. Switch the
  game off with *burger game* in the side menu; progress is saved in your browser.
- **Levels and POV scenes:** lifetime points unlock five levels, each a full-screen POV scene
  with its own reference, its own way of reacting to a press, and its own way of showing the
  videos:

  | Level | POV | A press… | Videos appear as… | Nod to |
  |---|---|---|---|---|
  | 1. The Grill (0) | fry cook on the lunch rush | flips a patty | the cook's thought clouds | Overcooked, fry-cook cartoons |
  | 2. The Drive Home (60) | night drive over a mountain pass | turns the wheel, the road swings | roadside signs | Initial D, OutRun |
  | 3. The Desk at 3 a.m. (150) | one more video before bed | hammers the keyboard | windows on an old desktop | Serial Experiments Lain |
  | 4. The Dungeon (280) | a gate opened under the drive-thru | swings your sword | system windows | Tower Dungeon, Dungeon Odyssey |
  | 5. The Cockpit (450) | you finally got in the burger | fires and syncs | hex HUD panels | Evangelion |

  After those five come **995 more stages, 1000 in all**, each only a few seconds of spamming.
  Every stage is a new reference (about 420 of them, from the IMDb Top 250, the most-cited
  "best games ever" lists, the MyAnimeList top chart and the reading list): a themed name,
  POV line and parody tagline, drawn as one of the five scenes, tinted by its zodiac sign
  with the reference's motif floating up. Every three stages are one decan of the zodiac
  (Aries I, II, III, Taurus I…). A quick "stage clear" and a burst of the motif mark each
  one; milestones (every 33rd, every 111th, 666 and 1000) get the big banner. The console
  logs every reference. The shop's *Stages* list jumps to any stage you've reached.
- **The detective game:** after the last chapter (stage 1000) the story continues as a 3D
  detective game, "The Case of the Endless Shift": investigate a rainy street, collect clue
  keys, then the Mystery Labyrinth's duels, riddles and final deduction. Reopen it from the
  side menu; preview it with `?case=1`. Code in `src/app/case/`.
- **WebGL:** as the stages climb, the site slowly turns into a WebGL 2D/3D hybrid: flat
  sprites of the stage's motif first, then a perspective grid floor, 3D burgers, a tunnel,
  and finally the player tilting into the scene (fully 3D from stage 600). Nothing until
  stage 6; nothing without WebGL2; a still frame with reduced motion.
- **Art and music by reference:** every stage takes on its reference's medium (3D CG,
  cel-shaded anime, cartoon, rubber-hose, pixel art, PS1 low-poly, ink, film noir, comic
  halftone, neon, watercolour) in the WebGL layer and over the page, and the remix plays in
  its genre (eurobeat for street racing, chiptune for 8-bit games, jazz, metal, choir,
  lo-fi, ragtime, western, horror, taiko, anime rock…). Genre-level only. See
  `src/app/game/art.ts` and `src/app/remix/grooves.ts`.
- **Friends:** Pip, Mira, Nori, Ketch, Sesame and Tomas join your crew along the way (shown
  under the score). Bonds grow in threes; each of five hearts unlocks a memory.
- **Anime nods:** speed lines, ゴゴゴ, "To Be Continued", eyecatch cards, sparkles and sweat
  drops, each logged to the console the first time.
- **The story:** after the opening, the game tells a story as visual-novel chapters (on
  reaching stages 2 to 5, 33, 111, 333, 666, 999 and 1000). It's about being one cog in a
  machine that runs on everyone pressing the button (nothing political). In form it borrows
  heavily from RAIN CODE (a rainy mystery labyrinth, a partner made of grill smoke) and
  Danganronpa (class trials: a nonstop debate where you shoot the weak point with the right
  truth bullet, and a cheerful host on the monitor). With the dark chapters on, an implied
  ritual gathers in the background in threes (from stage 33, then 111, 333, 666, 999): chalk,
  candles, robed shapes, a shadow with horns. Nothing is ever shown happening. It starts cheerful, then drifts into
  psychological horror: the burger loses its bun and becomes meat, a factory creeps into the
  scenes, the colours drain, and the title stops saying "Burger". It is never graphic: no gore,
  nothing shown; the darkest parts are only implied. Before the first dark chapter it asks:
  *Continue* or *Keep it light* (which skips the dark chapters and keeps the art cheerful). Read
  chapters again, see your clues, or *Wake up* (back to burgers) from the shop's Story list.
  Original writing; in spirit, a nod to slow-burn detective mysteries (RAIN CODE) and to the
  narrator who talks to you in *milk inside a bag of milk inside a bag of milk*. No spoilers.
- **Remix:** after a while in the game (30 presses), the videos start fading down and turn
  into music. Snapshots of the clips' audio are sampled into a small bank (silence skipped;
  past 12 samples, the oldest drop off), and a beat sequencer chops them into a loop that
  speeds up with your combo; the panel shows the samples and BPM. Only clips played from your
  server can be sampled (browsers don't let a page read a YouTube embed's audio); embeds are
  just turned down, and until there are samples the loop uses synth stabs. *Remix music* in
  the side menu switches it off (so does turning sounds off).
- **Pile-up mode:** every press of *Consume Another* leaves the clip that was playing in its
  own little window somewhere else on screen, still playing, so the burgers pile up. Normal
  presses find free space around the player; press fast enough and they start landing on top
  of each other (and the main player), tilted. Up to six windows (three on a phone), oldest
  closes first; each has a close button, and *Close the pile* clears them. Switch it off with
  *pile-up mode* in the side menu.
- **Commercial breaks:** between clips, a 5-second fake burger advert plays while the next one
  loads: made-up brands like *Mega Stack Tower*, *Bun Voyage Air* and *Midnight Drive-Thru*,
  plus nods to anime, manhwa and manga (*Black Grillmaster Steakhouse*, *Entry Plug Shakes*,
  *Status Window Snacks*, *Regression Diner*, *Plum Blossom Bun House*, *Nanomachine
  Seasoning*, *One-Press Grill*, *Goblin-Proof Kitchens*, *Black Sphere Kiosk*, *Grace Grill*,
  *Thousand-Year Tree Burgers*, *Imperial Field Rations*) and games (*Supersoldier Combo*,
  *Hero of Buns Supply Co.*, *The Arrow & Knee Tavern*, *Class Trial Café*, *Ever After
  Charms & Buns*, *Test Chamber Bakery*), usually picked to fit the clip
  coming up. *Skip ad* any time, or switch them off in the side menu. Preview one with
  `/?ad=entry-plug`; the ids are in [`src/app/commercials/ads.ts`](../src/app/commercials/ads.ts).
- **Spoiler-free:** every reference stays at premise level (the look, the setting, the
  running joke from the first chapters). No plot twists, deaths or endings, and all the art
  is original: no characters, logos or panels from the works themselves.
- **Sounds:** a very quiet ambient murmur with the odd "alien voice", and a sound for each
  moment, all synthesised in the browser. They start after your first click; switch them off
  in the side menu.
- **Admin area at `/login`** (full stack): Xbox 360-style blades for the library, adding
  YouTube videos, uploads and bulk imports. Hover a blade for 3 seconds, or click it.

## Quick start: just the site

One container, nothing else. It plays the built-in playlist.

```bash
curl -O https://raw.githubusercontent.com/taghead/burger.andrewchander.com/main/docker-compose.quickstart.yml
docker compose -f docker-compose.quickstart.yml up -d
```

No port is published by default: uncomment the `ports:` lines in the file (or point your
reverse proxy at `http://burger-web:8080`), then visit http://localhost:8080.

## Full stack: admin area, uploads, local copies, your own database

[`docker-compose.yml`](../docker-compose.yml) is all you need; it pulls everything from GitHub's
container registry and needs no other files from this repo.

| Container | What it is |
|---|---|
| `burger-web` | the site (nginx) |
| `burger-api` | the video library: playlist at `/api/videos`, admin API at `/login/api/` |
| `burger-worker` | converts uploads to WebM (ffmpeg) and downloads YouTube clips (yt-dlp) |
| `burger-db` | PostgreSQL |
| `burger-auth` | the sign-in server ([Supabase Auth / GoTrue](https://github.com/supabase/auth), open source), at `/login/auth/v1/` |
| `burger-mail` | Mailpit: catches password-reset emails |
| `burger-init`, `burger-setup` | one-off helpers: folders and random secrets on start; creating admins |

```bash
mkdir burger && cd burger
curl -O https://raw.githubusercontent.com/taghead/burger.andrewchander.com/main/docker-compose.yml
docker compose up -d
```

**1. Open it.** No ports are published until you choose:

- *On this machine:* uncomment the `ports:` lines under `burger-web` (and `burger-mail` for the email
  viewer) in `docker-compose.yml`, or create a `docker-compose.override.yml`:
  ```yaml
  services:
    burger-web:
      ports: ["127.0.0.1:8080:8080"]
    burger-mail:
      ports: ["127.0.0.1:8025:8025"]
  ```
  then `docker compose up -d` again. Site: http://localhost:8080, emails: http://localhost:8025.
- *Behind a reverse proxy or Cloudflare Tunnel:* run it on the stack's network and point it at
  `http://burger-web:8080`; set `TRUSTED_PROXIES` to its address.
- *Public HTTPS:* [`examples/docker-compose.https.yml`](../examples/docker-compose.https.yml) (Caddy).

Set `SITE_URL` in `.env` to the address people use: links in reset emails point there.

**2. Create your admin:**

```bash
docker compose run --rm burger-setup --email you@example.com
```

It asks for a password (hidden, at least 10 characters). Run it again to reset a password;
`--list` shows admins and `--remove you@example.com` removes one. Then sign in at `/login`.
There's no sign-up and no sign-in button on the public site.

**Or let `setup.sh` do both** (from a clone of the repo): it offers to open the site on
localhost, starts the stack (building the images if they can't be pulled), and creates the admin.

### Your data

Everything lives in **`./data/burger/`** (change it with `DATA_DIR`):

| Folder | What |
|---|---|
| `db/` | PostgreSQL |
| `media/` | the converted videos (`incoming/` holds uploads waiting for the worker) |
| `secrets/` | generated database passwords and the sign-in signing key |
| `api-secrets/` | only the API's own database password (and `youtube-cookies.txt` if you add one) |
| `mail/` | Mailpit's mailbox |

The folder is readable by root only, because it holds the secrets; use `sudo` to look
inside, and back it up as a whole.

### The admin area (`/login`)

Four blades. Hover one for 3 seconds or click it; arrow keys work too.

- **library:** every clip with its state (waiting, converting, downloading, failed with the
  reason and a *Retry* button), *Shown/Hidden*, *Edit* and *Delete*.
- **add youtube:** paste any link (watch, youtu.be, Shorts, embed); the title fills itself in
  unless you type one.
- **upload:** any common video (MP4, MOV, MKV, AVI, WebM, MPEG, WMV, FLV, 3GP…), with optional
  source details: where it was posted, original link, title, channel, date, notes. *Fill in
  the details from a sidecar .json* pre-fills the form.
- **bulk import:** a **ZIP** of videos, or a sidecar `.json` on its own.

Everything is converted to **WebM** (VP9 + Opus, up to 1080p) by the worker; files that are
already WebM-ready are copied as they are. Uploads appear on the site once converted. Files
are identified by their contents, and a ZIP's limits are counted while it's unpacked.

#### Sidecars

In a ZIP, a `sidecars.json` describes the videos, or `clip.json` / `clip.mp4.json` sits next to
`clip.mp4`. Every field is optional except `file` (a name in the ZIP) or `youtube` (a link):

```json
{
  "videos": [
    {
      "file": "krabby-patty.mp4",
      "title": "Krabby Patty (archived)",
      "visible": true,
      "source": {
        "platform": "youtube",
        "url": "https://www.youtube.com/watch?v=j8H4pm9Q-Rw",
        "channel": "Original uploader",
        "published": "2019-05-04",
        "notes": "Removed from YouTube; my copy."
      }
    },
    { "youtube": "https://youtu.be/qlCGh33eIFQ", "title": "A link to add and download" }
  ]
}
```

Platforms: youtube, tiktok, instagram, twitter, facebook, reddit, vimeo, other. The import
report in the blade lists anything skipped and why. The dead clips from the original
playlist are in [docs/dead-links.md](dead-links.md), with a ready-made
[sidecar](../examples/dead-links-sidecars.json) for your archived copies.

#### How clips play

- **Uploads** play in the retro player. One whose source was YouTube is labelled *"Archived copy,
  originally on YouTube"*, with a link to the original.
- **YouTube clips are downloaded automatically** (new ones, and the ones already in the
  library) and then play from your server: *"Playing a copy saved on this server · watch on
  YouTube"*. Until then, or if a download fails, they play from YouTube's embed.
  Set `YOUTUBE_DOWNLOAD=false` to keep embeds only. Downloading may be against YouTube's
  terms, so make sure you're allowed to host the clips.
- **"Confirm you're not a bot"?** That's YouTube blocking your server's IP address (common
  for home servers and VPSes), not the video. The sure fix is cookies: export `cookies.txt`
  from a browser signed in to YouTube, save it as `data/burger/api-secrets/youtube-cookies.txt`,
  set `YTDLP_COOKIES_FILE=/secrets/youtube-cookies.txt` in `.env`, `docker compose up -d`, then
  *Retry* the clips. A cookie-free thing to try first: the optional `burger-pot` PO-token
  helper (`COMPOSE_PROFILES=pot` and `YTDLP_POT_URL=http://burger-pot:4416` in `.env`). It
  helps on some IPs but isn't guaranteed.

### Cloudflare Zero Trust (optional second lock)

Everything sign-in related lives under one path, `/login`: the page, the sign-in server
(`/login/auth/v1/`) and the admin API (`/login/api/`). The public site needs nothing under
it. With Cloudflare (Tunnel or proxied DNS), add a **Zero Trust → Access → Application** for
`your-domain/login*` with your SSO policy, and nobody else even reaches the sign-in form.

### Using hosted Supabase instead

Set `SUPABASE_URL` and `SUPABASE_ANON_KEY` in `.env` and sign-in uses your Supabase project
(the local `burger-auth` service then sits idle). Create the user in Supabase, then
`docker compose run --rm burger-setup --email you@example.com` marks it as an admin. The clip
library still lives in the local database.

### Configuration

All optional; see [`.env.example`](../.env.example) for every setting with notes. The main ones:

| Variable | Default | What it does |
|---|---|---|
| `DATA_DIR` | `./data/burger` | Where everything is kept. |
| `PORT` | `8080` | Port for the site, once you open it (127.0.0.1 only). |
| `SITE_URL` | `http://localhost:8080` | The address people use. Links in reset emails point here. |
| `EXTRA_SITE_URLS` | empty | Other addresses the site is also served on, comma-separated, each ending in `/**` (e.g. `https://burger.devourer.xyz/**`), so sign-in works there too. |
| `MAX_UPLOAD_MB`, `MAX_IMPORT_MB` | `500`, `4096` | Largest upload (and each video in a ZIP); most a ZIP may unpack to. |
| `YOUTUBE_DOWNLOAD` | `true` | Download YouTube clips and serve them locally. |
| `YTDLP_COOKIES_FILE` | empty | Cookies for yt-dlp if YouTube blocks your server. |
| `WORKER_THREADS`, `WORKER_MEM_LIMIT` | `2`, `2g` | Conversion resources. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Mailpit | Real email for password resets. |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | empty | Use a hosted Supabase project for sign-in (anon / publishable key only). |
| `TRUSTED_PROXIES` | empty | IPs/CIDRs of a reverse proxy in front, so rate limits see real visitor IPs. |
| `BURGER_IMAGE`, `BURGER_API_IMAGE` | GHCR `:latest` | Pinned versions or a fork's images. |

### Building the images yourself

```bash
git clone https://github.com/taghead/burger.andrewchander.com && cd burger.andrewchander.com
docker compose -f docker-compose.yml -f docker-compose.build.yml up -d --build
```

### "manifest unknown" when pulling?

The images only exist once the **CI/CD** workflow has passed on `main` (see the Actions
tab), and both packages (`burger.andrewchander.com` and `burger.andrewchander.com/api`) must
be **Public** for anonymous pulls. Until then, build them as above (`setup.sh` does it
automatically).

> Forked this repo? Swap `taghead/burger.andrewchander.com` for your own `owner/repo` (or set
> `BURGER_IMAGE` / `BURGER_API_IMAGE` in `.env`).

## CI/CD (GitHub Actions, free for public repos)

[`.github/workflows/ci-cd.yml`](../.github/workflows/ci-cd.yml) runs on every push and pull request:

```
test ──┬── image ─────────────── Docker images → ghcr.io/taghead/burger.andrewchander.com
       │                                          ghcr.io/taghead/burger.andrewchander.com/api
       └── pages ── pages-deploy  website      → GitHub Pages
```

- **test**: validates data/config/Compose files, lints (TypeScript, templates, scripts,
  Dockerfiles, shell, workflows), audits dependencies, runs unit + property-based tests,
  script tests and the API's tests against a real PostgreSQL, and builds.
- **image**: builds both images, smoke-tests the site locked down, runs the browser suites
  against it, then starts the **whole Compose stack**, creates an admin the way the compose
  file describes and runs the admin browser tests (blades, YouTube add, upload with a sidecar,
  conversion and downloads by the worker, the retro player, a ZIP import, edit/hide/delete,
  a real password reset through Mailpit). Then it publishes `:latest`,
  `:sha-…` and, for tags like `v2.4.0`, `:2.4.0` / `:2.4`, with SBOMs and signed provenance.
  If anything fails, the run log shows the containers' logs and screenshots are attached to
  the run as an artifact.
- **pages**: builds the GitHub Pages version and runs browser tests on it (sub-path, meta
  CSP, deep links, `/login`).
- **pages-deploy**: publishes the site. Only on `main`, only after all of the above pass.

Pull requests run everything but publish nothing.

### One-time setup

1. **Docker images:** after the first green run, go to your GitHub profile → **Packages** and
   set both `burger.andrewchander.com` and `burger.andrewchander.com/api` to **Public**
   (Package settings → Change visibility).
2. **Website:** **Settings → Pages → Source: GitHub Actions**. The next push to `main`
   deploys to `https://taghead.github.io/burger.andrewchander.com/`. (Until Pages is on,
   the site is still built and tested, and the run shows a notice instead of failing.)
3. Optional repository variables (**Settings → Secrets and variables → Actions → Variables**):

| Variable | What it does |
|---|---|
| `PAGES_CNAME` | Your own domain, e.g. `burger.andrewchander.com`. Point its DNS at GitHub Pages (CNAME to `taghead.github.io`) and set the same domain under Settings → Pages. |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Rarely needed: Pages has no video API, so `/login` there can sign in but has nothing to manage. Leave empty unless you host the API elsewhere (anon/publishable key only; the build refuses service keys). |

Verify an image's provenance with
`gh attestation verify oci://ghcr.io/taghead/burger.andrewchander.com:latest --owner taghead`.

### Docker vs GitHub Pages

Both are free. GitHub Pages is the simplest: no server at all. The Docker image is the most
locked down, because Pages can't send custom headers:

| | Docker image | GitHub Pages |
|---|---|---|
| Content-Security-Policy | header, fresh nonce per request | `<meta>` tag, script hashes |
| Inline styles | nonce only | `'unsafe-inline'` (styles only) |
| Anti-framing (`frame-ancestors`, `X-Frame-Options`) | yes | not possible |
| Rate limits, request limits | yes (nginx) | GitHub's CDN |
| Runtime settings | env vars at start-up | repository variables at build time |
| Admin area, uploads | yes (full stack) | no: built-in playlist only |

## Security hardening

**Container**
- Multi-stage build; the runtime is `nginx-unprivileged` (Alpine) running as uid 101, no Node or build tools inside.
- Works with a read-only root filesystem, all capabilities dropped and `no-new-privileges` (see `docker-compose.yml`).
- Dependencies installed with `npm ci --ignore-scripts` from the lockfile; build context is an allow-list (`.dockerignore`).
- Startup validates `SUPABASE_*` and refuses unsafe values (service keys, non-https URLs, injection attempts).

**HTTP**
- Strict Content-Security-Policy with a fresh per-response nonce (no `unsafe-inline`), Trusted Types, `frame-ancestors 'none'`, and only `youtube-nocookie.com` allowed in frames.
- `nosniff`, `X-Frame-Options`, COOP/CORP, strict `Referrer-Policy`, a locked-down `Permissions-Policy`, HSTS behind TLS.
- Only `GET`/`HEAD`, except writes to `/login/api/` and `/login/auth/v1/` when those services run; per-IP rate and connection limits (tighter for sign-in and the admin API); tiny body/header limits and short timeouts; dotfiles hidden; no nginx version in headers.
- Fonts and icons are self-hosted (no Google Fonts requests); every script and stylesheet, including lazy-loaded chunks, carries a Subresource Integrity hash.

**App**
- No `innerHTML` or direct DOM writes; everything goes through Angular templates.
- Video IDs are validated and embeds are locked to `youtube-nocookie.com` in a sandboxed iframe.
- Sign-in uses supabase-js v2 with PKCE against the local auth server (or your Supabase project); generic messages (no account enumeration); password rules (10+ characters) enforced by the server; client-side cool-down plus server rate limits. With hosted Supabase, set the same password length and rate limits in **Supabase → Authentication**.

**Media worker**
- ffmpeg and yt-dlp run in their own container (non-root, read-only, no capabilities, memory-capped), separate from the API.
- Inputs are opened only with real video demuxers over the file protocol, so a "video" that is secretly a playlist can't make ffmpeg read other files or fetch URLs. Every run has a time limit.
- ZIP entries are never written under their own names; sizes are counted while unpacking (zip-bomb safe); encrypted and unknown entries are skipped and reported.
- yt-dlp runs without config files or cache, with a size cap and a time limit, and is only ever given an 11-character video id.

**Admin area and uploads**
- Sign-up is off; admins come only from `setup.sh`. The admin API checks every request's token with the sign-in server and requires a confirmed email on the admin list.
- The auth server's own admin endpoints are never reachable through the site. The JWT signing key is only in the auth server and the one-off `burger-setup` container; the API never sees it (it has its own secrets volume with just its database password).
- `./data/burger` is root-only (0700); secrets are generated on first start by `burger-init`, which has no network.
- Each service has its own least-privilege database role (`auth_admin` → schema `auth`, `burger_api` → schema `burger`); random passwords are generated on first start.
- Uploads are streamed to disk, stopped at the size limit, identified by their first bytes (not name or declared type), saved under random UUID names and served only by that exact pattern with a video content type, `nosniff` and `media-src 'self'`. Failed or interrupted uploads leave nothing behind.
- All input is validated on the server (links must be http(s) without credentials, no markup in text fields, real dates), and the browser re-validates what the API sends back.

**Supply chain**
- GitHub Actions pinned to commit SHAs, least-privilege `permissions`, no persisted checkout credentials.
- Dependabot for npm, Docker base images and Actions; `npm audit` gate in CI.

## Burger clips

The built-in list is [`src/app/videos.json`](../src/app/videos.json): the original 2021 clips that are still online. The ones that died are listed, not replaced, in [docs/dead-links.md](dead-links.md).

Five clips repeat quickly. For more variety, import [`examples/more-burger-clips.json`](../examples/more-burger-clips.json) (13 more borgir, Krabby Patty and "hamburger cheeseburger big mac whopper" clips, all online in December 2026) in the admin area's *bulk import* blade, or add your own.

- With the full stack, add, upload, bulk-import, hide and remove clips in the admin area at `/login`.
- For the built-in list (quick start, GitHub Pages, and the first start of a new library): `{ "id": "<11-char YouTube id>", "title": "…" }`
- Check they're all still alive and embeddable: `npm run check:videos` (also runs weekly in CI and on PRs that touch the list).

## Development

Needs Node 22.22+ or 24.15+.

```bash
npm ci
npm start            # http://localhost:4200
npm run lint
npm test             # unit tests
npm run test:coverage
npm run build        # → dist/burger

cd api && npm ci && npm test   # API tests (set TEST_DATABASE_URL for the integration ones)
```

Browser tests (the public site, `/login` against a fake Supabase, and the admin area against the full stack) run in CI against the real containers;
see [CONTRIBUTIONS.md](../CONTRIBUTIONS.md) to run them locally.

For the admin area during development, run the full stack (`./setup.sh`, or `docker compose up -d --build` after changes) and use http://localhost:8080; `npm start` is for working on the public pages.

## More

- [CHANGELOG.md](../CHANGELOG.md): project history, hand-made and AI-assisted
- [docs/architecture.md](architecture.md): how it works today
- [CONTRIBUTIONS.md](../CONTRIBUTIONS.md) · [SECURITY.md](../SECURITY.md)
- [docs/](./): the original 2021 project charter, technical notes and TypeScript refresher (historical)
