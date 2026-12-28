"""End-to-end tests of the admin area against the full stack (site + API + auth
server + database + Mailpit), e.g. `docker compose up` plus an admin created
with docker compose run --rm burger-setup (or setup.sh). Run: python e2e/test_admin.py

Env:
  BASE_URL        default http://localhost:8080. Use the same host as SITE_URL
                  (the reset link must come back to the origin that asked for it).
  ADMIN_EMAIL     an admin account (required)
  ADMIN_PASSWORD  its password (required)
  MAILPIT_URL     default http://localhost:8025; set RESET_PASSWORD to also test a
                  real password reset (the admin's password becomes RESET_PASSWORD).
  BROWSER_CHANNEL, SCREENSHOT_DIR (optional)
"""
import asyncio, json, os, re, sys, urllib.error, urllib.request, zipfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import annotate, failure_shots, new_page, run, screenshots, watch_problems  # noqa: E402
from playwright.async_api import async_playwright, expect  # noqa: E402

BASE = os.environ.get("BASE_URL", "http://localhost:8080").rstrip("/")
EMAIL = os.environ["ADMIN_EMAIL"]
PASSWORD = os.environ["ADMIN_PASSWORD"]
MAILPIT = os.environ.get("MAILPIT_URL", "http://localhost:8025").rstrip("/")
RESET_PASSWORD = os.environ.get("RESET_PASSWORD")
CHANNEL = os.environ.get("BROWSER_CHANNEL") or None
ARGS = ["--no-sandbox"] if hasattr(os, "geteuid") and os.geteuid() == 0 else []
VIDEO = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fixtures", "archived-clip.webm")
YT_ID = "jNQXAC9IVRw"  # added and removed again by this test
YT_ID_2 = "Xq8vQ2pL3sA"  # added by the bulk import, then removed
UPLOAD_TITLE = "E2E archived burger"
results = []


def check(name, cond, detail=""):
    results.append((name, bool(cond)))
    print(("PASS " if cond else "FAIL ") + name + (f"  [{detail}]" if detail and not cond else ""))
    if not cond:
        annotate(f"{os.path.basename(__file__)}: {name}", detail)


def status(path, method="GET", headers=None, data=None):
    req = urllib.request.Request(BASE + path, method=method, headers=headers or {}, data=data)
    try:
        with urllib.request.urlopen(req) as r:
            return r.status
    except urllib.error.HTTPError as e:
        return e.code


def mailpit(path):
    with urllib.request.urlopen(MAILPIT + path) as r:
        return json.load(r)


async def until(pg, expression, timeout=15):
    """Polls a JS expression. (wait_for_function evals strings, which our CSP blocks.)"""
    for _ in range(int(timeout * 5)):
        if await pg.evaluate(expression):
            return True
        await pg.wait_for_timeout(200)
    raise AssertionError(f"timed out waiting for: {expression}")


async def open_blade(pg, tab, caption):
    """Opens a dashboard blade (click) and returns its panel."""
    await pg.get_by_role("tab", name=tab, exact=True).click()
    panel = pg.locator("[role=tabpanel]")
    await expect(panel.get_by_role("heading", name=caption)).to_be_visible()
    return panel


async def sign_in(pg, password=PASSWORD):
    await pg.goto(BASE + "/login", wait_until="networkidle")
    await pg.get_by_label("Email").fill(EMAIL)
    await pg.get_by_label("Password", exact=True).fill(password)
    await pg.get_by_role("button", name="Sign in", exact=True).click()
    await pg.get_by_text("Signed in as").wait_for(timeout=15000)


async def main():
    # Server-level checks that need no browser
    check("public playlist API answers", status("/api/videos") == 200)
    check("admin API refuses anonymous requests", status("/login/api/me") == 401)
    check("admin API refuses a forged token",
          status("/login/api/me", headers={"Authorization": "Bearer " + "x" * 40}) == 401)
    check("auth server's admin endpoints are not exposed", status("/login/auth/v1/admin/users") == 404)
    check("sign-up is switched off",
          status("/login/auth/v1/signup", "POST", {"Content-Type": "application/json"},
                 json.dumps({"email": "intruder@example.com", "password": "intruder-pass-1"}).encode()) in (400, 403, 422))

    async with async_playwright() as p, failure_shots("admin"):
        b = await p.chromium.launch(channel=CHANNEL, args=ARGS)
        pg = await new_page(b, viewport={"width": 1280, "height": 900})
        problems = []
        watch_problems(pg, BASE, problems)

        await sign_in(pg)
        check("admin signs in and sees the dashboard", await pg.get_by_text(f"Signed in as {EMAIL.lower()}").count() == 1)
        check("the dashboard opens on the library blade", await pg.get_by_role("tab", selected=True).inner_text() == "library")
        library = pg.locator("ul.library > li")
        await library.first.wait_for()
        start_count = await library.count()
        check("library lists the clips", start_count >= 1, start_count)

        # Add a YouTube video (title typed, so the test doesn't depend on YouTube's oEmbed)
        yt = await open_blade(pg, "add youtube", "Add a YouTube video")
        await yt.get_by_label("YouTube link or video ID").fill(f"https://www.youtube.com/shorts/{YT_ID}")
        await yt.get_by_label("Title", exact=True).fill("E2E YouTube clip")
        await yt.get_by_role("button", name="Add video").click()
        # The typed title wins, even if the title lookup (started when the link field
        # lost focus) finishes afterwards.
        await expect(yt.locator(".message")).to_have_text('Added "E2E YouTube clip".', timeout=15000)
        check("adds a YouTube video", True)
        await yt.get_by_label("YouTube link or video ID").fill(f"https://youtu.be/{YT_ID}")
        await yt.get_by_label("Title", exact=True).fill("again")
        await yt.get_by_role("button", name="Add video").click()
        await expect(yt.locator(".message")).to_contain_text("already in the list")
        check("refuses the same YouTube video twice", True)

        # Upload an archived clip whose source was YouTube
        up = await open_blade(pg, "upload", "Upload a video")
        fake = os.path.join(os.environ.get("TMPDIR", "/tmp"), "not-a-video.mp4")
        with open(fake, "w") as f:
            f.write("<html><script>alert(1)</script></html>" + " " * 600)
        await up.locator("input[type=file]").first.set_input_files(fake)
        await up.get_by_label("Title", exact=True).fill("fake")
        await up.get_by_role("button", name="Upload").click()
        await expect(up.locator(".message.error")).to_contain_text("not a video", timeout=15000)
        check("rejects a file that isn't really a video", True)

        await up.locator("input[type=file]").first.set_input_files(VIDEO)
        # Details come from a sidecar file, then one is changed by hand.
        sidecar = os.path.join(os.environ.get("TMPDIR", "/tmp"), "archived-clip.json")
        with open(sidecar, "w") as f:
            json.dump({"title": UPLOAD_TITLE, "source": {"platform": "youtube", "url": "https://www.youtube.com/watch?v=AAAAAAAAAAA",
                       "channel": "Burger Archive", "published": "2019-05-04", "notes": "Deleted by the uploader in 2023."}}, f)
        await up.locator("input[type=file]").nth(1).set_input_files(sidecar)
        await expect(up.locator(".message")).to_contain_text("Filled in from archived-clip.json")
        check("a sidecar .json fills in the upload form",
              await up.get_by_label("Title", exact=True).input_value() == UPLOAD_TITLE
              and await up.get_by_label("Channel or account").input_value() == "Burger Archive")
        await up.get_by_role("button", name="Upload").click()
        await expect(up.locator(".message")).to_contain_text(f'Uploaded "{UPLOAD_TITLE}"', timeout=30000)
        check("uploads a video with its source details", True)

        # The worker converts the upload and downloads the YouTube clip.
        await open_blade(pg, "library", "Your burger clips")
        await expect(library).to_have_count(start_count + 2)
        row = library.filter(has_text=UPLOAD_TITLE)
        await expect(row.locator(".status")).to_have_count(0, timeout=60000)
        check("the worker converts the upload to WebM", "from YouTube" in await row.inner_text())
        yt_row = library.filter(has_text="E2E YouTube clip")
        await expect(yt_row).to_contain_text("served from this server", timeout=60000)
        check("the YouTube clip is downloaded and served locally", True)

        # Show only the uploaded clip, then check it on the public page
        for i in range(await library.count()):
            item = library.nth(i)
            if UPLOAD_TITLE in await item.inner_text():
                continue
            switch = item.get_by_role("switch")
            if await switch.get_attribute("aria-checked") == "true":
                await switch.click()
                await expect(switch).to_have_attribute("aria-checked", "false")
        await pg.goto(BASE + "/", wait_until="networkidle")
        player = pg.locator(".retro")
        await player.wait_for(timeout=15000)
        check("an archived clip plays in the retro player (not an embed)", await pg.locator(".player iframe").count() == 0)
        note = await pg.locator(".archive-note").inner_text()
        check("the player says it's an archived copy, with the source", "originally on YouTube" in note and "Burger Archive" in note, note)
        check("the title strip shows the channel", "Burger Archive" in await pg.locator(".title-strip .channel").inner_text())
        src = await pg.locator(".retro video").get_attribute("src")
        check("video is served from /uploads/ as WebM", re.fullmatch(r"uploads/[0-9a-f-]{36}\.webm", src or ""), src)
        if await pg.locator(".big-play").count():
            await pg.locator(".big-play").click()
        await until(pg, "document.querySelector('.retro video').currentTime > 0.5")
        check("the video actually plays", True)
        await player.focus()
        await pg.keyboard.press("k")
        await until(pg, "document.querySelector('.retro video').paused", 5)
        check("'k' pauses, like YouTube", True)
        check("video file is served with a video type", status("/" + src) == 200)

        # Back to the dashboard: edit, show everything again, delete what we added
        await pg.goto(BASE + "/login", wait_until="networkidle")
        await pg.get_by_text("Signed in as").wait_for(timeout=15000)
        await library.first.wait_for()
        row = library.filter(has_text=UPLOAD_TITLE)
        await row.get_by_role("button", name="Edit").click()
        row = library.filter(has=pg.locator("form.edit"))  # the title is now an input value
        await row.get_by_label("Title", exact=True).fill(UPLOAD_TITLE + " (edited)")
        await row.get_by_label("Notes").fill("")
        await row.get_by_role("button", name="Save").click()
        await expect(pg.locator("[role=tabpanel] .message").last).to_contain_text("Saved", timeout=10000)
        check("edits a clip's title and source details", await library.filter(has_text=UPLOAD_TITLE + " (edited)").count() == 1)

        for i in range(await library.count()):
            switch = library.nth(i).get_by_role("switch")
            if await switch.get_attribute("aria-checked") == "false":
                await switch.click()
                await expect(switch).to_have_attribute("aria-checked", "true")
        for title in [UPLOAD_TITLE + " (edited)", "E2E YouTube clip"]:
            item = library.filter(has_text=title)
            await expect(item).to_have_count(1, timeout=10000)
            await item.get_by_role("button", name="Delete").click()
            await item.get_by_role("button", name="Really delete?").click()
            await expect(library.filter(has_text=title)).to_have_count(0, timeout=10000)
        check("deletes clips (with a confirm step)", await library.count() == start_count)
        check("deleted video file is gone", status("/" + src) == 404)

        # Bulk import: a ZIP with a sidecars.json, a per-file sidecar and a YouTube link
        zpath = os.path.join(os.environ.get("TMPDIR", "/tmp"), "e2e-import.zip")
        with zipfile.ZipFile(zpath, "w") as z:
            z.write(VIDEO, "clips/one.webm")
            z.write(VIDEO, "two.webm")
            z.writestr("two.json", json.dumps({"title": "E2E bulk two", "source": {"platform": "tiktok"}}))
            z.writestr("sidecars.json", json.dumps({"videos": [
                {"file": "clips/one.webm", "title": "E2E bulk one", "source": {"platform": "youtube", "channel": "Bulk"}},
                {"youtube": f"https://youtu.be/{YT_ID_2}", "title": "E2E bulk link"},
                {"file": "missing.mp4"},
            ]}))
            z.writestr("notes.txt", "ignored")
        bulk = await open_blade(pg, "bulk import", "Bulk import")
        await bulk.locator("input[type=file]").set_input_files(zpath)
        await bulk.get_by_role("button", name="Import").click()
        report = bulk.locator(".imports > li").first
        await expect(report).to_contain_text("3 added", timeout=60000)
        check("bulk import adds the videos and the YouTube link", True)
        await report.locator("details").evaluate("d => { d.open = true; }")
        await expect(report.locator("details li")).to_have_count(2)
        text = await report.inner_text()
        check("the import report lists what was skipped", "missing.mp4" in text and "notes.txt" in text, text.replace("\n", " | "))
        await open_blade(pg, "library", "Your burger clips")
        for title in ["E2E bulk one", "E2E bulk two", "E2E bulk link"]:
            await expect(library.filter(has_text=title)).to_have_count(1, timeout=30000)
        await expect(library.locator(".status.busy")).to_have_count(0, timeout=90000)
        check("imported clips are converted and downloaded", True)
        check("sidecar details are applied", "from TikTok" in await library.filter(has_text="E2E bulk two").inner_text())
        for title in ["E2E bulk one", "E2E bulk two", "E2E bulk link"]:
            item = library.filter(has_text=title)
            await item.get_by_role("button", name="Delete").click()
            await item.get_by_role("button", name="Really delete?").click()
            await expect(library.filter(has_text=title)).to_have_count(0, timeout=10000)

        # Accessibility of the dashboard (separate context with CSP bypassed for axe)
        axe_path = os.path.join(os.path.dirname(__file__), "..", "node_modules", "axe-core", "axe.min.js")
        if os.path.exists(axe_path):
            ax = await new_page(b, bypass_csp=True, viewport={"width": 1280, "height": 900})
            await sign_in(ax)
            await ax.locator("ul.library > li").first.wait_for()
            await ax.wait_for_timeout(600)  # let the blade finish swinging in
            await ax.add_script_tag(content=open(axe_path).read())
            found = await ax.evaluate(
                "axe.run(document, {resultTypes:['violations']}).then(r => r.violations.map(v => v.id + ' x' + v.nodes.length))")
            check("no accessibility violations: admin dashboard", not found, found)

        await pg.get_by_role("button", name="Sign out").click()
        await expect(pg.get_by_role("heading", name="Admin sign in")).to_be_visible()
        check("signs out", True)

        # A real password reset through the auth server and Mailpit
        if RESET_PASSWORD:
            before = {m["ID"] for m in mailpit("/api/v1/messages")["messages"]}
            await pg.get_by_role("button", name="Forgot password").click()
            await pg.get_by_label("Email").fill(EMAIL)
            await pg.get_by_role("button", name="Send reset link").click()
            await expect(pg.locator(".card .message")).to_contain_text("If an account exists")
            link = None
            for _ in range(30):
                fresh = [m for m in mailpit("/api/v1/messages")["messages"] if m["ID"] not in before]
                if fresh:
                    body = mailpit(f"/api/v1/message/{fresh[0]['ID']}")
                    found = re.search(r'href="([^"]+/login/auth/v1/verify[^"]+)"', body.get("HTML", "")) or \
                        re.search(r"(\S+/login/auth/v1/verify\S+)", body.get("Text", ""))
                    link = found and found.group(1).replace("&amp;", "&")
                    break
                await pg.wait_for_timeout(1000)
            check("reset email arrives with a link through /login/auth/v1", link, link)
            if link:
                await pg.goto(link, wait_until="networkidle")
                await expect(pg.get_by_role("heading", name="Choose a new password")).to_be_visible(timeout=15000)
                check("reset link lands on /login to choose a new password", "/login" in pg.url, pg.url)
                await pg.get_by_label("New password").fill(RESET_PASSWORD)
                await pg.get_by_role("button", name="Save password").click()
                await pg.get_by_text("Signed in as").wait_for(timeout=15000)
                await pg.get_by_role("button", name="Sign out").click()
                await sign_in(pg, RESET_PASSWORD)
                check("can sign in with the new password", True)

        check("no CSP violations or page errors from the site", not problems, problems)
        if any(not ok for _, ok in results):
            await screenshots("admin")
        await b.close()
    failed = [n for n, ok in results if not ok]
    print(f"\n{len(results) - len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)


run(main, "admin")
