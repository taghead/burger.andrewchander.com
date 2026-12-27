# <p align="center"> :hamburger: burger.andrewchander.com :hamburger: </p>

<p align="center"><img src="docs/img/previews/v0.15/v0.15_Desktop.gif" alt="v0.15 preview"></p>

Press the button, consume a random burger clip. That's it. That's the site.

## About this project: hand-made, then AI-updated

This site was **originally made by hand** by Andrew ([taghead](https://github.com/taghead)),
starting in February 2021 as an Angular learning project (first taghead.xyz, then
burger.devourer.xyz). Everything up to 2023, about 140 commits, was written manually.

In **December 2026** it was brought up to date **with the help of an AI assistant**
(Claude, by Anthropic). That meant upgrading Angular 11 to 22, hardening security,
containerising it, refreshing the clips, fixing bugs, adding tests and an admin area for uploads. The idea, design and
original code are human-made; the AI work is in commits authored as "Claude". See
[CHANGELOG.md](CHANGELOG.md) for exactly what changed. The 2021 docs in [docs/](docs/) are
kept as historical records.

**Stack:** Angular 22 (standalone, zoneless, signals) · Angular Material · hardened nginx in a non-root container · optional self-hosted admin area: Node API, PostgreSQL and Supabase's open-source auth server (or a hosted [Supabase](https://supabase.com) project).

## Quick start: just the site

One container, nothing to set up. It plays the built-in playlist.

```bash
curl -O https://raw.githubusercontent.com/taghead/burger.andrewchander.com/main/docker-compose.quickstart.yml
docker compose -f docker-compose.quickstart.yml up -d
# → http://localhost:8080
```

Or without Compose:

```bash
docker run -d --name burger -p 127.0.0.1:8080:8080 \
  --read-only --tmpfs /tmp:rw,noexec,nosuid,size=16m \
  --cap-drop ALL --security-opt no-new-privileges:true \
  ghcr.io/taghead/burger.andrewchander.com:latest
```

## Full stack: admin area, uploads and your own database

[`docker-compose.yml`](docker-compose.yml) runs everything on your machine, no accounts
anywhere else needed:

| Service | What it is |
|---|---|
| `burger` | the site (nginx), the only thing with a port: `127.0.0.1:8080` |
| `api` | the video library: public playlist at `/api/videos`, admin API at `/login/api/` |
| `db` | PostgreSQL, holding the clip list and admin list |
| `auth` | the sign-in server ([Supabase Auth / GoTrue](https://github.com/supabase/auth), open source), at `/login/auth/v1/` |
| `mailpit` | catches password-reset emails, web UI on `127.0.0.1:8025` |
| `secrets`, `setup` | one-off helpers: generate random passwords on first start; create admins |

```bash
git clone https://github.com/taghead/burger.andrewchander.com && cd burger.andrewchander.com
./setup.sh
```

`setup.sh` starts the stack, waits until it's healthy, then asks for an email and password
for your **admin account** (hidden input, at least 10 characters). Then:

- **Site:** http://localhost:8080
- **Admin:** http://localhost:8080/login
- **Emails:** http://localhost:8025 (where password-reset emails land, unless you set `SMTP_*`)

Run `./setup.sh` again any time to add another admin or reset a password; `./setup.sh --list`
and `./setup.sh --remove you@example.com` manage the list. There is **no sign-up** and no
sign-in button on the public site: admins are created only with `setup.sh`.

### The admin area (`/login`)

- **Add a YouTube video** by pasting any link (watch, youtu.be, Shorts, embed); the title
  fills itself in.
- **Upload a video** (MP4, WebM, MOV or Ogg, up to `MAX_UPLOAD_MB`) for clips that are no
  longer online, with optional **source details**: where it was posted, the original link,
  title, channel, date and notes. Files are checked by their contents, not their name, and
  stored under random names.
- A clip whose source was **YouTube** plays in a **YouTube-style player** (title bar, channel,
  red progress bar, `k`/`f`/`m`/arrow-key shortcuts) marked **"Archived copy, originally on
  YouTube"** with a link to the original. Clips from elsewhere use a plain player with the
  same note. It isn't YouTube's real player, and it doesn't use YouTube's logo.
- **Hide/show, edit or delete** any clip. The public site uses this list once the API is
  running; without it (quick start, GitHub Pages) it falls back to the built-in playlist.

### Cloudflare Zero Trust (optional second lock)

Everything sign-in related lives under one path, `/login`: the page, the sign-in server
(`/login/auth/v1/`) and the admin API (`/login/api/`). The public site needs nothing under
it. So with Cloudflare (Tunnel or proxied DNS) you can add a **Zero Trust → Access →
Application** for `your-domain/login*` with your SSO policy, and nobody else even reaches the
sign-in form. Password-reset links also go to `/login/auth/v1/verify`, so you'll pass the
Access check before using one.

### Using hosted Supabase instead

Set `SUPABASE_URL` and `SUPABASE_ANON_KEY` in `.env` and the site and API use your Supabase
project for sign-in (the local `auth` service then sits idle). Create the user in Supabase,
then `./setup.sh --email you@example.com` marks it as an admin. The clip library still lives
in the local database.

### Configuration

All optional. Copy [`.env.example`](.env.example) to `.env`.

| Variable | Default | What it does |
|---|---|---|
| `PORT` | `8080` | Port on this machine (bound to 127.0.0.1). |
| `SITE_URL` | `http://localhost:8080` | The address people use. Links in reset emails point here. |
| `MAX_UPLOAD_MB` | `500` | Largest video upload. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Mailpit | Real email for password resets. |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | empty | Use a hosted Supabase project for sign-in. The **anon / publishable** key only: containers refuse `service_role` / `sb_secret_` keys. |
| `TRUSTED_PROXIES` | empty | IPs/CIDRs of a reverse proxy in front (comma separated), so rate limits and logs see each visitor's real IP. |
| `BURGER_IMAGE`, `BURGER_API_IMAGE` | GHCR `:latest` | Use pinned versions or a fork's images. |

Settings are read when the containers start, so the same images work everywhere and no keys
are baked in. Generated passwords and the signing key live in the `secrets` volume, never in
`.env`.

### Public site with HTTPS

[`examples/docker-compose.https.yml`](examples/docker-compose.https.yml) adds Caddy with
automatic Let's Encrypt certificates in front of the full stack:

```bash
# .env: DOMAIN=burger.example.com, SITE_URL=https://burger.example.com, plus SMTP_*
export COMPOSE_FILE=docker-compose.yml:examples/docker-compose.https.yml
docker compose up -d && ./setup.sh
```

Using your own proxy (Traefik, nginx, Cloudflare Tunnel…)? Have it send
`X-Forwarded-Proto: https` (the site then adds HSTS) and set `TRUSTED_PROXIES` to its address.

### "manifest unknown" when pulling?

The images only exist once the **CI/CD** workflow has passed on `main` (see the Actions
tab), and each package (`burger.andrewchander.com` and `burger.andrewchander.com/api`) must be
set to **Public** for anonymous pulls. Until then `setup.sh` builds them locally
automatically, or run `docker compose up -d --build`.

> Forked this repo? Swap `taghead/burger.andrewchander.com` for your own `owner/repo` (or set
> `BURGER_IMAGE` / `BURGER_API_IMAGE` in `.env`).

## CI/CD (GitHub Actions, free for public repos)

[`.github/workflows/ci-cd.yml`](.github/workflows/ci-cd.yml) runs on every push and pull request:

```
test ──┬── image ─────────────── Docker images → ghcr.io/taghead/burger.andrewchander.com
       │                                          ghcr.io/taghead/burger.andrewchander.com/api
       └── pages ── pages-deploy  website      → GitHub Pages
```

- **test**: validates data/config/Compose files, lints (TypeScript, templates, scripts,
  Dockerfiles, shell, workflows), audits dependencies, runs unit + property-based tests,
  script tests and the API's tests against a real PostgreSQL, and builds.
- **image**: builds both images, smoke-tests the site locked down, runs the browser suites
  against it, then starts the **whole Compose stack**, creates an admin the way `setup.sh`
  does and runs the admin browser tests (YouTube add, upload, the YouTube-style player,
  edit/hide/delete, a real password reset through Mailpit). Then it publishes `:latest`,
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

**Admin area and uploads**
- Sign-up is off; admins come only from `setup.sh`. The admin API checks every request's token with the sign-in server and requires a confirmed email on the admin list.
- The auth server's own admin endpoints are never reachable through the site. The JWT signing key is only in the auth server and the one-off `setup` container; the API never sees it (it has its own secrets volume with just its database password).
- Each service has its own least-privilege database role (`auth_admin` → schema `auth`, `burger_api` → schema `burger`); random passwords are generated on first start.
- Uploads are streamed to disk, stopped at the size limit, identified by their first bytes (not name or declared type), saved under random UUID names and served only by that exact pattern with a video content type, `nosniff` and `media-src 'self'`. Failed or interrupted uploads leave nothing behind.
- All input is validated on the server (links must be http(s) without credentials, no markup in text fields, real dates), and the browser re-validates what the API sends back.

**Supply chain**
- GitHub Actions pinned to commit SHAs, least-privilege `permissions`, no persisted checkout credentials.
- Dependabot for npm, Docker base images and Actions; `npm audit` gate in CI.

## Burger clips

Clips live in [`src/app/videos.json`](src/app/videos.json). Short, silly, meme-style burger content: Krabby Patties, *borgir*, *hamburger cheeseburger big mac whopper*, odd fast-food ads.

- With the full stack, add, upload, hide and remove clips in the admin area at `/login`.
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
see [CONTRIBUTIONS.md](CONTRIBUTIONS.md) to run them locally.

For the admin area during development, run the full stack (`./setup.sh`, or `docker compose up -d --build` after changes) and use http://localhost:8080; `npm start` is for working on the public pages.

## More

- [CHANGELOG.md](CHANGELOG.md): project history, hand-made and AI-assisted
- [docs/architecture.md](docs/architecture.md): how it works today
- [CONTRIBUTIONS.md](CONTRIBUTIONS.md) · [SECURITY.md](SECURITY.md)
- [docs/](docs/): the original 2021 project charter, technical notes and TypeScript refresher (historical)
