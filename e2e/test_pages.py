"""Browser checks of the GitHub Pages build (scripts/build-pages.mjs), served by
e2e/pages_server.py the way GitHub Pages serves it.

Env: BASE_URL (default http://127.0.0.1:8090/burger.andrewchander.com),
     EXPECT_ACCOUNTS=1 if the build was made with Supabase settings,
     BROWSER_CHANNEL (optional).
"""
import asyncio, os, re, sys, urllib.error, urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import annotate, failure_shots, new_page, run, screenshots, watch_problems  # noqa: E402
from playwright.async_api import async_playwright, expect  # noqa: E402

BASE = os.environ.get("BASE_URL", "http://127.0.0.1:8090/burger.andrewchander.com").rstrip("/")
EXPECT_ACCOUNTS = os.environ.get("EXPECT_ACCOUNTS") == "1"
CHANNEL = os.environ.get("BROWSER_CHANNEL") or None
ARGS = ["--no-sandbox"] if hasattr(os, "geteuid") and os.geteuid() == 0 else []
results = []


def check(name, cond, detail=""):
    results.append((name, bool(cond)))
    print(("PASS " if cond else "FAIL ") + name + (f"  [{detail}]" if detail and not cond else ""))
    if not cond:
        annotate(f"{os.path.basename(__file__)}: {name}", detail)


def get(path):
    try:
        with urllib.request.urlopen(BASE + path) as r:
            return r.status, r.read().decode()
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()


async def main():
    status, html = get("/")
    check("home page is served", status == 200)
    meta = re.search(r'<meta http-equiv="Content-Security-Policy" content="([^"]+)"', html)
    check("CSP is in a <meta> tag", meta)
    csp = meta.group(1) if meta else ""
    check("inline scripts are allowed by hash, not 'unsafe-inline'",
          "'sha256-" in csp and "script-src 'self' 'unsafe-inline'" not in csp)
    check("Trusted Types enforced", "require-trusted-types-for 'script'" in csp)
    check("no nonce placeholders or nonce attributes left", "__CSP_NONCE__" not in html and "nonce=" not in html)
    check("meta CSP comes before any script", html.find("Content-Security-Policy") < html.find("<script"))
    status404, html404 = get("/no/such/page")
    check("unknown paths fall back to the app (404.html)", status404 == 404 and "<app-root" in html404)
    _, cfg = get("/config.json")
    check("config.json is published", '"supabaseUrl"' in cfg)
    check("no service keys in config.json", "service_role" not in cfg and "sb_secret_" not in cfg)

    async with async_playwright() as p, failure_shots("pages"):
        b = await p.chromium.launch(channel=CHANNEL, args=ARGS)
        pg = await new_page(b, viewport={"width": 1280, "height": 900})
        problems, config_requests = [], []
        watch_problems(pg, BASE.split("/", 3)[0] + "//" + BASE.split("/")[2], problems)
        pg.on("request", lambda r: config_requests.append(r.url) if r.url.endswith("config.json") else None)
        await pg.goto(BASE + "/", wait_until="networkidle")

        check("config.json is loaded from the sub-path", config_requests and all(
            u == BASE + "/config.json" for u in config_requests), config_requests)
        frame = pg.locator(".player iframe")
        check("player embeds youtube-nocookie.com",
              (await frame.get_attribute("src") or "").startswith("https://www.youtube-nocookie.com/embed/"))

        now = pg.locator(".now-playing")
        h0 = await pg.evaluate("history.length")
        prev, repeats = await now.inner_text(), 0
        for _ in range(10):
            await pg.locator("button.consume").click()
            try:
                await expect(now).not_to_have_text(prev, timeout=5000)
            except AssertionError:
                repeats += 1
            prev = await now.inner_text()
        check("'Consume another' changes the clip every time", repeats == 0)
        check("changing clips does not grow Back history", await pg.evaluate("history.length") == h0)

        check("no sign-in button on the public page",
              await pg.locator("mat-toolbar").get_by_role("button", name="Login").count() == 0)

        # /login works from the sub-path (via 404.html) and lazy-loads under the meta CSP.
        await pg.goto(BASE + "/login", wait_until="networkidle")
        card = pg.locator(".card").first
        expected = "Admin sign in" if EXPECT_ACCOUNTS else "isn't set up"
        try:
            await expect(card).to_contain_text(expected, timeout=10000)
            shown = True
        except AssertionError:
            shown = False
        page_text = (await card.inner_text())[:120] if await card.count() else ""
        if EXPECT_ACCOUNTS:
            check("/login shows the admin sign-in (accounts configured)", shown, page_text)
        else:
            check("/login explains sign-in isn't set up", shown, page_text)

        await pg.goto(BASE + "/deep/link", wait_until="networkidle")
        check("deep links render the app", await pg.locator("button.consume").count() == 1)

        check("no CSP violations or page errors from the site", not problems, problems)
        if any(not ok for _, ok in results):
            await screenshots("pages")
        await b.close()

    failed = [n for n, ok in results if not ok]
    print(f"\n{len(results) - len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)


run(main, "pages")
