<p align="center"><img src="docs/img/consume.svg" alt="" width="640"></p>

<h1 align="center">Consume the borgor</h1>

<p align="center"><i>Press the button. The grill is always warm.</i></p>

<p align="center">Hand-made by taghead back in 2021 · updated with AI assistance in 2026</p>

---

### Set up

```bash
mkdir burger && cd burger
curl -O https://raw.githubusercontent.com/taghead/burger.andrewchander.com/main/docker-compose.yml
docker compose up -d
docker compose run --rm burger-setup --email you@example.com
```

No ports are open until you open them: uncomment the `ports:` lines in `docker-compose.yml`, or point
a reverse proxy at `http://burger-web:8080`. Then visit the site, and `/login` to add clips.

Optional settings live in [`.env.example`](.env.example). Your data stays in `./data/burger`.

### Update

```bash
docker compose pull && docker compose up -d
```

### Everything else

[The full guide](docs/guide.md) · [Changelog](CHANGELOG.md) · [Security](SECURITY.md) ·
[Contributing](CONTRIBUTIONS.md)

<sub>Some chapters turn dark. You'll be asked first.</sub>
