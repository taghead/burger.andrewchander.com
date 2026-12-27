# Security policy

## Reporting a vulnerability

Please **don't** open a public issue. Use GitHub's private reporting instead:
**Security → Report a vulnerability** on this repository.

Include what you found, how to reproduce it, and the image tag or commit you tested.

## Supported versions

Only the latest image (`:latest`, built from `main`) and the most recent release tag receive fixes.

## Operator checklist

- Only ever set `SUPABASE_ANON_KEY` to the anon / publishable key.
- Turn on Row Level Security for every Supabase table.
- In Supabase → Authentication: require email confirmation, set the minimum password length to 10+, keep rate limits on, and restrict redirect URLs to your domain.
- Serve over HTTPS via a reverse proxy that sets `X-Forwarded-Proto: https`.
- Run the container as in `docker-compose.yml` (read-only, no capabilities, `no-new-privileges`).
