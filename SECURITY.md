# Security policy

## Reporting a vulnerability

Please **don't** open a public issue. Use GitHub's private reporting instead:
**Security → Report a vulnerability** on this repository.

Include what you found, how to reproduce it, and the image tag or commit you tested.

## Supported versions

Only the latest image (`:latest`, built from `main`) and the most recent release tag receive fixes.

## Operator checklist

- Keep `/login*` private if you can: Cloudflare Zero Trust (Access) or another SSO proxy in front of that one path adds a second lock on the admin area.
- Set `SITE_URL` to your real address and configure `SMTP_*`, so password-reset links work and go through your domain.
- Back up the `db-data`, `media` and `secrets` volumes together; `secrets` holds the generated database passwords and the JWT signing key. Never copy it into `.env` or the repo.
- Remove admins you no longer need: `./setup.sh --list`, `./setup.sh --remove you@example.com`.
- Only ever set `SUPABASE_ANON_KEY` to the anon / publishable key.
- Turn on Row Level Security for every Supabase table.
- In Supabase → Authentication: require email confirmation, set the minimum password length to 10+, keep rate limits on, and restrict redirect URLs to your domain.
- Serve over HTTPS via a reverse proxy that sets `X-Forwarded-Proto: https`.
- Run the containers as in `docker-compose.yml` (read-only where possible, no capabilities, `no-new-privileges`, ports bound to 127.0.0.1).
