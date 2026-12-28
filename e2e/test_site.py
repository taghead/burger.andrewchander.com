"""End-to-end checks of the public site (no account needed). Run against any
running copy: python e2e/test_site.py

Env: BASE_URL (default http://127.0.0.1:8080), BROWSER_CHANNEL (optional).
"""
import asyncio, os, re, sys, urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import annotate, failure_shots, new_page, run, screenshots, watch_problems  # noqa: E402
from playwright.async_api import async_playwright, expect

BASE = os.environ.get("BASE_URL", "http://127.0.0.1:8080")
CHANNEL = os.environ.get("BROWSER_CHANNEL") or None
ARGS = ["--no-sandbox"] if hasattr(os, "geteuid") and os.geteuid() == 0 else []
results = []


def check(name, cond, detail=""):
    results.append((name, bool(cond)))
    print(("PASS " if cond else "FAIL ") + name + (f"  [{detail}]" if detail and not cond else ""))
    if not cond:
        annotate(f"{os.path.basename(__file__)}: {name}", detail)


async def main():
    # Server-level checks
    try:
        with urllib.request.urlopen(BASE + "/", timeout=10) as r:
            html = r.read().decode()
            csp = r.headers.get("Content-Security-Policy", "")
    except OSError as err:
        check(f"the site answers at {BASE}", False, f"{type(err).__name__}: {err}")
        sys.exit(1)
    nonce = re.search(r"'nonce-([0-9a-f]+)'", csp)
    check("CSP header carries a nonce", nonce)
    check("every nonce in the page matches the header",
          nonce and set(re.findall(r'nonce="([^"]+)"', html)) == {nonce.group(1)})
    check("no placeholder nonce left in the page", "__CSP_NONCE__" not in html)
    try:
        with urllib.request.urlopen(BASE + "/3rdpartylicenses.txt", timeout=10) as r:
            check("third-party licences are served", r.status == 200 and b"MIT" in r.read())
    except OSError as err:
        check("third-party licences are served", False, f"{type(err).__name__}: {err}")

    async with async_playwright() as p, failure_shots("site"):
        b = await p.chromium.launch(channel=CHANNEL, args=ARGS)
        pg = await new_page(b, viewport={"width": 1280, "height": 900})
        problems = []
        watch_problems(pg, BASE, problems)
        await pg.goto(BASE, wait_until="networkidle")

        # A clip plays from YouTube's embed, or (full stack) from a copy saved on the server.
        await pg.locator(".player iframe, .retro video").first.wait_for()
        if await pg.locator(".retro video").count():
            src = await pg.locator(".retro video").get_attribute("src") or ""
            check("local copy plays from /uploads/", re.fullmatch(r"uploads/[0-9a-f-]{36}\.webm", src), src)
            check("retro player has a label for screen readers", bool(await pg.locator(".retro").get_attribute("aria-label")))
        else:
            frame = pg.locator(".player iframe")
            src = await frame.get_attribute("src") or ""
            check("player embeds youtube-nocookie.com", src.startswith("https://www.youtube-nocookie.com/embed/"), src)
            check("player iframe is sandboxed", "allow-scripts" in (await frame.get_attribute("sandbox") or ""))
            check("player sends only the origin as referrer",
                  await frame.get_attribute("referrerpolicy") == "strict-origin-when-cross-origin")
            check("player has a title for screen readers", bool(await frame.get_attribute("title")))

        now = pg.locator(".now-playing")
        m = re.search(r"burger (\d+) out of (\d+)", await now.inner_text())
        check("now-playing counter is in range", m and 1 <= int(m.group(1)) <= int(m.group(2)))

        total = int(m.group(2)) if m else 1
        h0 = await pg.evaluate("history.length")
        prev, repeats, seen = await now.inner_text(), 0, set()
        # The page load plays the first clip of a round, so it counts too.
        order = [re.sub(r"burger \d+ out of", "", prev)]
        for _ in range(max(30, total * 3) - 1):
            await pg.locator("button.consume").click()
            try:
                await expect(now).not_to_have_text(prev, timeout=5000)
            except AssertionError:
                repeats += 1
            prev = await now.inner_text()
            seen.add(prev)
            order.append(re.sub(r"burger \d+ out of", "", prev))
        check("'Consume another' never repeats the same clip twice in a row", repeats == 0)
        check("every clip comes up", len({o for o in order}) == total, f"{len(set(order))} of {total}")
        # Karmatic shuffle: within any run of `total` presses after the first round, no clip repeats.
        rounds_ok = all(len(set(order[i:i + total])) == total for i in range(0, len(order) - total + 1, total))
        check("each clip plays once before any repeats (karmatic shuffle)", rounds_ok)
        check("changing clips does not grow Back history", await pg.evaluate("history.length") == h0)
        check("exactly one player in the page", await pg.locator(".player iframe, .retro video").count() == 1)

        # Keyboard: the main button works with Enter
        before = await now.inner_text()
        await pg.locator("button.consume").focus()
        await pg.keyboard.press("Enter")
        try:
            await expect(now).not_to_have_text(before, timeout=5000)
            keyboard_ok = True
        except AssertionError:
            keyboard_ok = False
        check("'Consume another' works from the keyboard", keyboard_ok)

        # Commercial breaks (on by default for visitors)
        ads = await new_page(b, keep_ads=True)
        await ads.goto(BASE + "/", wait_until="networkidle")
        await ads.locator("button.consume").click()
        brk = ads.locator("app-commercial-break .commercial")
        await brk.wait_for(state="visible", timeout=5000)
        check("'Consume Another' plays a fake commercial break first",
              await ads.locator(".player iframe, .retro video").count() == 0)
        check("the break says it's not a real company",
              "Not a real company" in await brk.locator(".fine").inner_text())
        check("the break counts down and says what's next",
              "resumes in" in await brk.locator(".countdown").inner_text()
              and "Up next:" in await brk.locator(".countdown").inner_text())
        await brk.get_by_role("button", name=re.compile("Skip ad")).click()
        try:
            await expect(brk).to_have_count(0, timeout=3000)
            await expect(ads.locator(".player iframe, .retro video")).to_have_count(1, timeout=5000)
            skipped = True
        except AssertionError:
            skipped = False
        check("'Skip ad' goes straight to the clip", skipped)
        await ads.locator("button.consume").click()
        await brk.wait_for(state="visible", timeout=5000)
        try:  # 5-second break, then the clip
            await expect(brk).to_have_count(0, timeout=9000)
            await expect(ads.locator(".player iframe, .retro video")).to_have_count(1, timeout=5000)
            ended = True
        except AssertionError:
            ended = False
        check("the break ends by itself after its countdown", ended)
        await ads.locator("button[aria-label='Open menu']").click()
        await ads.get_by_role("button", name=re.compile("commercial breaks")).click()
        await ads.keyboard.press("Escape")
        await ads.locator("button.consume").click()
        await ads.wait_for_timeout(400)
        check("commercial breaks can be switched off in the menu",
              await brk.count() == 0 and await ads.evaluate("localStorage.getItem('burger.ads')") == "off")
        await ads.context.close()

        # The burger game: onboarding, the story, scoring and the shop
        gm = await new_page(b, keep_game=True)
        await gm.goto(BASE + "/", wait_until="networkidle")
        btn = gm.locator("button.consume")
        box1 = await btn.bounding_box()
        check("first visit: the button asks to be pressed",
              "press me" in (await gm.locator(".consume-dock .prompt").inner_text()))
        await btn.click()
        try:
            await expect(gm.locator(".consume-dock .prompt")).to_contain_text("3 times", timeout=3000)
            asked = True
        except AssertionError:
            asked = False
        check("…then asks for three more presses", asked)
        for _ in range(3):
            await btn.click()
        story = gm.get_by_role("dialog", name="The legend of the burger")
        try:
            await expect(story).to_be_visible(timeout=3000)
            told = True
        except AssertionError:
            told = False
        check("…then a story plays", told)
        await gm.keyboard.press("Escape")
        try:
            await expect(story).to_have_count(0, timeout=3000)
            skipped = True
        except AssertionError:
            skipped = False
        check("the story can be skipped (Esc)", skipped)
        box2 = await btn.bounding_box()
        centre = lambda bx: (bx["x"] + bx["width"] / 2, bx["y"] + bx["height"] / 2)
        (x1, y1), (x2, y2) = centre(box1), centre(box2)
        check("the button stays in the same place", abs(x1 - x2) < 2 and abs(y1 - y2) < 2)
        for _ in range(12):
            await btn.click(delay=5)
        score = gm.get_by_role("region", name="Burger game score")
        text = await score.inner_text()
        check("spamming scores points and builds a combo",
              "COMBO" in text.upper() and await gm.evaluate("JSON.parse(localStorage.getItem('burger.game.v1')).bucks") >= 12)
        check("playing: the page becomes a POV scene (level 1: the grill)",
              await gm.evaluate("document.documentElement.dataset.scene") == "grill"
              and await gm.locator("app-scene .scene-grill").count() == 1)
        check("the score panel shows the level and progress to the next one",
              "LV 1" in text and await score.get_by_role("progressbar").count() == 1)
        await score.get_by_role("button", name=re.compile("Shop")).click()
        shop = gm.get_by_role("dialog", name="Burger Shop")
        try:
            await expect(shop).to_be_visible(timeout=3000)
            await expect(shop.get_by_text("Bigger Spatula")).to_be_visible()
            await expect(shop.get_by_text("Solid gold")).to_be_visible()
            shopped = True
        except AssertionError:
            shopped = False
        check("the shop opens, with upgrades and skins", shopped)
        check("the shop lists the scenes, later ones locked",
              await shop.get_by_text("The Drive Home").count() == 1 and await shop.get_by_text("🔒").count() >= 3)
        await gm.keyboard.press("Escape")
        await gm.context.close()

        # Pile-up: each press pops the playing clip out into its own window
        pile = await new_page(b, keep_pileup=True)
        await pile.goto(BASE + "/", wait_until="networkidle")
        for _ in range(3):
            await pile.locator("button.consume").click()
            await pile.wait_for_timeout(1500)  # slow presses: no overlaps
        wins = pile.locator(".pile-window")
        check("pile-up: every press leaves the last clip playing in a window",
              await wins.count() == 3 and await pile.locator(".pile-window iframe, .pile-window video").count() == 3)
        boxes = [await wins.nth(i).bounding_box() for i in range(3)]
        def hit(a, b):
            return a["x"] < b["x"] + b["width"] and b["x"] < a["x"] + a["width"] and a["y"] < b["y"] + b["height"] and b["y"] < a["y"] + a["height"]
        main_box = await pile.locator("app-body .player, app-body app-archived-player").first.bounding_box()
        check("pile-up: slow presses never cover the main player",
              not any(hit(bx, main_box) for bx in boxes))
        for _ in range(6):
            await pile.locator("button.consume").click()
        check("pile-up: never more than six windows", await wins.count() <= 6)
        await pile.get_by_role("button", name=re.compile("Close the pile")).click()
        try:
            await expect(wins).to_have_count(0, timeout=3000)
            cleared = True
        except AssertionError:
            cleared = False
        check("pile-up: 'Close the pile' closes them all", cleared)
        await pile.context.close()

        # Widgets around the screen: medals, achievements and the mascot
        hud = await new_page(b)
        await hud.goto(BASE + "/", wait_until="networkidle")
        await hud.evaluate("localStorage.removeItem('burger.count')")
        await hud.locator("button.consume").click()
        await hud.locator("button.consume").click()
        try:
            await expect(hud.locator(".toast.medal")).to_contain_text("Double Bite", timeout=3000)
            await expect(hud.locator(".toast.achievement")).to_contain_text("First Bite", timeout=3000)
            toasts = True
        except AssertionError:
            toasts = False
        check("quick presses earn a medal, and the first burger an achievement", toasts)
        await hud.get_by_role("button", name="Burger buddy: tap for a line").click()
        check("the mascot says something when tapped",
              len((await hud.locator(".buddy .bubble").inner_text()).strip()) > 0)
        await hud.goto(BASE + "/?encounter=class-trial", wait_until="networkidle")
        try:
            await expect(hud.locator(".stage .actor")).to_have_count(2, timeout=4000)
            await expect(hud.locator(".stage .bubble")).to_contain_text("Who ate the pickles", timeout=4000)
            met = True
        except AssertionError:
            met = False
        check("two mascots meet and talk", met)
        await hud.locator("button[aria-label='Open menu']").click()
        await hud.get_by_role("button", name=re.compile("mascot")).click()
        await hud.keyboard.press("Escape")
        try:
            await expect(hud.locator("app-hud .mascot")).to_have_count(0, timeout=3000)
            await expect(hud.locator("app-hud .stage")).to_have_count(0, timeout=3000)
            off = True
        except AssertionError:
            off = False
        check("the mascot and pop-ups can be switched off in the menu", off)
        await hud.context.close()

        # Side menu
        await pg.locator("button[aria-label='Open menu']").click()
        await pg.locator("mat-drawer nav").wait_for(state="visible")
        check("menu opens", (await pg.locator("mat-drawer nav h2").inner_text()).strip().lower() == "secret menu")
        try:  # focus moves in once the opening animation finishes
            await expect(pg.locator("mat-drawer nav button").first).to_be_focused(timeout=5000)
            focused = True
        except AssertionError:
            focused = False
        check("focus moves into the open menu", focused)
        await pg.keyboard.press("Escape")
        try:
            await expect(pg.locator("mat-drawer nav")).to_be_hidden(timeout=5000)
            closed = True
        except AssertionError:
            closed = False
        check("menu closes with Escape", closed)

        check("footer says it was hand-made and AI-updated",
              "Hand-made" in await pg.locator("footer .origin").inner_text())
        check("icons render as inline SVG", await pg.locator("app-icon svg path").count() >= 1)

        # No sign-in button on the public site: the admin area is /login only
        check("no sign-in button in the header",
              await pg.locator("mat-toolbar").get_by_role("button", name=re.compile("log ?in|sign ?in", re.I)).count() == 0)

        # Deep links fall back to the app
        await pg.goto(BASE + "/some/deep/link", wait_until="networkidle")
        check("deep links load the app", await pg.locator("button.consume").count() == 1)

        # /config.json is preloaded by the HTML and the app reuses that response
        pl = await new_page(b)
        cdp = await pl.context.new_cdp_session(pl)
        await cdp.send("Network.enable")
        initiators = []
        cdp.on("Network.requestWillBeSent",
               lambda e: initiators.append(e["initiator"]["type"]) if e["request"]["url"].endswith("/config.json") else None)
        await pl.goto(BASE, wait_until="networkidle")
        check("config.json is fetched once, by the preload", initiators == ["parser"], initiators)

        # "Reduce motion" users: Material skips animations, menu must still take focus
        rm = await new_page(b, reduced_motion="reduce")
        await rm.goto(BASE, wait_until="networkidle")
        await rm.locator("button[aria-label='Open menu']").click()
        try:
            await expect(rm.locator("mat-drawer nav button").first).to_be_focused(timeout=5000)
            rm_ok = True
        except AssertionError:
            rm_ok = False
        check("menu works with 'reduce motion' turned on", rm_ok)

        # If scripts can't load at all, the page still says something
        ns = await new_page(b)
        await ns.route("**/*.js", lambda r: r.abort())
        await ns.goto(BASE)
        placeholder = await ns.evaluate(
            "getComputedStyle(document.querySelector('app-root'), '::before').content")
        check("shows 'Loading burgers…' before (or without) scripts", "Loading burgers" in placeholder, placeholder)

        # Accessibility (axe-core). Test-only context with CSP bypassed so axe can run.
        axe_path = os.path.join(os.path.dirname(__file__), "..", "node_modules", "axe-core", "axe.min.js")
        if os.path.exists(axe_path):
            axe_js = open(axe_path).read()
            ax = await new_page(b, keep_ads=True, bypass_csp=True)
            await ax.goto(BASE, wait_until="networkidle")

            async def axe(label):
                await ax.add_script_tag(content=axe_js)
                found = await ax.evaluate(
                    "axe.run(document, {resultTypes:['violations']}).then(r => r.violations.map(v => v.id + ' x' + v.nodes.length))")
                check(f"no accessibility violations: {label}", not found, found)

            await axe("home page")
            await ax.locator("button.consume").click()
            await ax.locator("app-commercial-break .commercial").wait_for(state="visible")
            await ax.wait_for_timeout(600)  # after the tune-in animation
            await axe("commercial break")
            await ax.locator("app-commercial-break .skip").click()
            await ax.locator("button[aria-label='Open menu']").click()
            await ax.wait_for_timeout(700)
            await axe("side menu")
            await ax.keyboard.press("Escape")
            await ax.wait_for_timeout(500)
            await ax.goto(BASE + "/login", wait_until="networkidle")
            await ax.wait_for_timeout(500)
            submit = ax.get_by_role("button", name="Sign in", exact=True)
            if await submit.count():
                await submit.click()  # shows the validation errors
                await ax.wait_for_timeout(500)
            await axe("admin sign-in page")
        else:
            print("SKIP accessibility checks (run npm ci first for axe-core)")

        check("no CSP violations or page errors from the site", not problems, problems)
        if any(not ok for _, ok in results):
            await screenshots("site")
        await b.close()

    failed = [n for n, ok in results if not ok]
    print(f"\n{len(results) - len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)


run(main, "site")
