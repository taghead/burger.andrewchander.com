Contributions are made by members of this repository. Please follow the criteria below.
If anything is unclear, create an issue using the label **question**.

> This project was built by hand from 2021 (originally organised through ClickUp, see the
> historical notes at the bottom). In December 2026 it was modernised with help from an AI
> assistant; those commits are authored as "Claude" so it's always clear what was AI-made.
> If you use AI tools for a contribution, please say so in the pull request too.

## Important instructions

Secrets never go in the repository. The site reads its Supabase settings at runtime from
environment variables (`SUPABASE_URL`, `SUPABASE_ANON_KEY`), so there are no environment
files to protect any more. For local development, put values in `public/config.json` and
don't commit them, or use a `.env` file (already git-ignored) with Docker Compose.

Never use the Supabase `service_role` / `sb_secret_` key anywhere in this project.

## Before opening a pull request

Run everything CI runs:

```bash
npm ci
npm run validate
npm run lint
npm test
npm run test:scripts
npm run build
npm run check:videos     # if you touched src/app/videos.json
(cd api && npm ci && npm test)   # TEST_DATABASE_URL=postgres://postgres:…@127.0.0.1:5432/postgres for the DB tests
```

To run the browser tests, serve a build (for example with `docker compose up` or
`docker run` using `SUPABASE_URL=http://localhost:54321` and any anon-style key), start the
fake auth server with `python3 e2e/mock_gotrue.py`, then run `npm run e2e`
(needs `pip install -r e2e/requirements.txt && playwright install chromium`).

For the admin tests, start the full stack and create an admin, then run them against it:

```bash
./setup.sh --email admin@example.com
BASE_URL=http://localhost:8080 ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD='…' \
  python3 e2e/test_admin.py     # add RESET_PASSWORD='…' to also test a real reset via Mailpit
```

Set `SCREENSHOT_DIR=/tmp/shots` to keep screenshots when a browser test fails, and
`E2E_CPU_THROTTLE=4` to run the browser 4x slower (shakes out timing races).

## Requesting an issue

Request an issue using the label **feature** and provide details. No formalities required.

## Pull request process

- Keep dependencies out of the repo (`node_modules`, `dist`).
- Bump the version in `package.json` and add a line to `CHANGELOG.md`.
- Target the `main` branch. Main always contains the latest merged code, and every push
  to it publishes `ghcr.io/taghead/burger.andrewchander.com:latest`.

## Build and tag a release

Tag the commit with a three-part version to publish a versioned Docker image:

```bash
git tag -a v2.1.0 -m "v2.1.0"
git push origin v2.1.0
```

This publishes `:2.1.0` and `:2.1` alongside `:latest`. (Two-part tags like the old
`v0.1` style no longer trigger a release build.)

---

## Historical notes (2021 workflow)

The original team picked up work from a ClickUp board. Branches and commits carried the
ClickUp task ID, for example:

```bash
git checkout -b "CU-32u7m4_Create-Development-Environment_Andrew"
git commit -m "CU-32u7m4 - Create Development Environment"
```

and releases went from a development branch to a release branch, tagged like `v0.1`.
