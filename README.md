# <p align="center"> :hamburger: burger.andrewchander.com :hamburger: </p>

<p align="center"><img src="docs/img/previews/v0.15/v0.15_Desktop.gif" alt="v0.15 preview"></p>

Press the button, consume a random burger clip. That's it. That's the site.

## About this project: hand-made, then AI-updated

This site was **originally made by hand** by Andrew ([taghead](https://github.com/taghead)),
starting in February 2021 as an Angular learning project (first taghead.xyz, then
burger.devourer.xyz). Everything up to 2023, about 140 commits, was written manually.

In **December 2026** it was brought up to date **with the help of an AI assistant**
(Claude, by Anthropic). That meant upgrading Angular 11 to 22, hardening security,
containerising it, refreshing the clips, fixing bugs and adding tests. The idea, design and
original code are human-made; the AI work is in commits authored as "Claude". See
[CHANGELOG.md](CHANGELOG.md) for exactly what changed. The 2021 docs in [docs/](docs/) are
kept as historical records.

**Stack:** Angular 22 (standalone, zoneless, signals) · Angular Material · optional [Supabase](https://supabase.com) accounts · hardened nginx in a non-root container.

## Run it with Docker (recommended)

A multi-arch image (amd64 + arm64) is published to GitHub Container Registry on every push to `main`.

```bash
curl -O https://raw.githubusercontent.com/taghead/burger.andrewchander.com/main/docker-compose.yml
docker compose up -d
# → http://localhost:8080
```

Or without Compose:

```bash
docker run -d --name burger -p 127.0.0.1:8080:8080 \
  --read-only --tmpfs /tmp:rw,noexec,nosuid,size=16m \
  --cap-drop ALL --security-opt no-new-privileges:true \
  ghcr.io/taghead/burger.andrewchander.com:latest
```

> If you forked this repo, swap `taghead/burger.andrewchander.com` for your own `owner/repo` (or set `BURGER_IMAGE` in `.env`).

### "manifest unknown" when pulling?

The image only exists once the **CI/CD** workflow has passed on `main`
(see the Actions tab), and the package must be set to **Public** for anonymous pulls.
Until then, build it yourself from a checkout of this repo:

```bash
docker compose up -d --build
```

### Configuration

| Variable | Default | What it does |
|---|---|---|
| `SUPABASE_URL` | empty | Supabase project URL (`https://xyz.supabase.co`). Empty = accounts off. |
| `SUPABASE_ANON_KEY` | empty | The **anon / publishable** key. The container refuses to start if you give it a `service_role` or `sb_secret_` key. |
| `TRUSTED_PROXIES` | empty | IPs/CIDRs of a reverse proxy in front (comma separated). nginx then uses each visitor's real IP for rate limits and logs. Without it, a spoofed `X-Forwarded-For` is ignored. |

Settings are read when the container starts, so the same image works everywhere and no keys are baked into it. Copy `.env.example` to `.env` to set them for Compose.

### Public site with HTTPS

[`examples/docker-compose.https.yml`](examples/docker-compose.https.yml) puts Caddy in front with automatic Let's Encrypt certificates:

```bash
echo "DOMAIN=burger.example.com" > .env   # DNS must point at this server
docker compose -f examples/docker-compose.https.yml up -d
```

Using your own proxy (Traefik, nginx, Cloudflare Tunnel…)? Have it send `X-Forwarded-Proto: https` (the container then adds HSTS) and set `TRUSTED_PROXIES` to its address.

## CI/CD (GitHub Actions, free for public repos)

[`.github/workflows/ci-cd.yml`](.github/workflows/ci-cd.yml) runs on every push and pull request:

```
test ──┬── image ─────────────── Docker image → ghcr.io/taghead/burger.andrewchander.com
       └── pages ── pages-deploy  website     → GitHub Pages
```

- **test**: validates data/config files, lints (TypeScript, templates, scripts, Dockerfile,
  shell, workflows), audits dependencies, runs unit + property-based tests and script tests,
  and builds.
- **image**: builds the container, smoke-tests it locked down, runs the browser suites
  against it, then publishes `:latest`, `:sha-…` and, for tags like `v2.3.0`, `:2.3.0` /
  `:2.3`, with an SBOM and signed provenance.
- **pages**: builds the GitHub Pages version and runs browser tests on it (sub-path, meta
  CSP, deep links, every account path).
- **pages-deploy**: publishes the site. Only on `main`, only after all of the above pass.

Pull requests run everything but publish nothing.

### One-time setup

1. **Docker image:** after the first green run, go to your GitHub profile → **Packages** →
   burger.andrewchander.com → **Package settings** and set it to **Public**.
2. **Website:** **Settings → Pages → Source: GitHub Actions**. The next push to `main`
   deploys to `https://taghead.github.io/burger.andrewchander.com/`. (Until Pages is on,
   the site is still built and tested, and the run shows a notice instead of failing.)
3. Optional repository variables (**Settings → Secrets and variables → Actions → Variables**):

| Variable | What it does |
|---|---|
| `PAGES_CNAME` | Your own domain, e.g. `burger.andrewchander.com`. Point its DNS at GitHub Pages (CNAME to `taghead.github.io`) and set the same domain under Settings → Pages. |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Turn on accounts for the Pages site (anon/publishable key only; the build refuses service keys). Add the site's URL to Supabase → Authentication → URL configuration. |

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

## Security hardening

**Container**
- Multi-stage build; the runtime is `nginx-unprivileged` (Alpine) running as uid 101, no Node or build tools inside.
- Works with a read-only root filesystem, all capabilities dropped and `no-new-privileges` (see `docker-compose.yml`).
- Dependencies installed with `npm ci --ignore-scripts` from the lockfile; build context is an allow-list (`.dockerignore`).
- Startup validates `SUPABASE_*` and refuses unsafe values (service keys, non-https URLs, injection attempts).

**HTTP**
- Strict Content-Security-Policy with a fresh per-response nonce (no `unsafe-inline`), Trusted Types, `frame-ancestors 'none'`, and only `youtube-nocookie.com` allowed in frames.
- `nosniff`, `X-Frame-Options`, COOP/CORP, strict `Referrer-Policy`, a locked-down `Permissions-Policy`, HSTS behind TLS.
- Only `GET`/`HEAD`; per-IP rate and connection limits; tiny body/header limits and short timeouts; dotfiles hidden; no nginx version in headers.
- Fonts and icons are self-hosted (no Google Fonts requests); every script and stylesheet, including lazy-loaded chunks, carries a Subresource Integrity hash.

**App**
- No `innerHTML` or direct DOM writes; everything goes through Angular templates.
- Video IDs are validated and embeds are locked to `youtube-nocookie.com` in a sandboxed iframe.
- Supabase v2 with PKCE; generic auth messages (no account enumeration); email/password validation; client-side cool-down. Enforce the same password length (10+) and rate limits in **Supabase → Authentication**, and enable Row Level Security on every table you add.

**Supply chain**
- GitHub Actions pinned to commit SHAs, least-privilege `permissions`, no persisted checkout credentials.
- Dependabot for npm, Docker base images and Actions; `npm audit` gate in CI.

## Burger clips

Clips live in [`src/app/videos.json`](src/app/videos.json). Short, silly, meme-style burger content: Krabby Patties, *borgir*, *hamburger cheeseburger big mac whopper*, odd fast-food ads.

- Add one: `{ "id": "<11-char YouTube id>", "title": "…" }`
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
```

Browser tests (the public site, and every account path against a fake Supabase) run in CI against the real container;
see [CONTRIBUTIONS.md](CONTRIBUTIONS.md) to run them locally.

For accounts during development, run Supabase locally (`npx supabase start`) and put its URL and anon key in `public/config.json` (don't commit real values).

## More

- [CHANGELOG.md](CHANGELOG.md): project history, hand-made and AI-assisted
- [docs/architecture.md](docs/architecture.md): how it works today
- [CONTRIBUTIONS.md](CONTRIBUTIONS.md) · [SECURITY.md](SECURITY.md)
- [docs/](docs/): the original 2021 project charter, technical notes and TypeScript refresher (historical)
