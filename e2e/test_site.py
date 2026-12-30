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
              "STAGE 1/1000" in text and "Aries" in text and await score.get_by_role("progressbar").count() == 1)
        for _ in range(25):  # with the 12 above: past the remix start (30 presses)
            for _attempt in range(4):
                try:
                    await btn.click(delay=5, timeout=1500)
                    break
                except Exception:
                    await gm.keyboard.press("Escape")  # a chapter opened on the way: skip it
        try:
            await expect(score).to_contain_text("Remix", timeout=5000)
            remixing = True
        except AssertionError:
            remixing = False
        check("after a while, the videos start turning into a remix", remixing)
        try:  # stage 2's chapter opens a few seconds after the stage: let it, then skip it
            await gm.locator("app-novel .novel").wait_for(timeout=6000)
            await gm.wait_for_timeout(300)
            await gm.keyboard.press("Escape")
            await gm.locator("app-novel .novel").wait_for(state="detached", timeout=3000)
        except Exception:
            pass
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
        check("the shop lists the stages, later ones locked",
              await shop.get_by_text("The Drive Home").count() >= 1 and await shop.get_by_text("🔒").count() >= 1)
        await gm.keyboard.press("Escape")
        await gm.context.close()

        # The story: a chapter after a level-up, and a content note before it turns dark
        vn = await new_page(b, keep_game=True)
        await vn.add_init_script("localStorage.setItem('burger.game.v1', JSON.stringify({stage:'play',xp:59,scene:'grill'}))")
        await vn.goto(BASE + "/", wait_until="networkidle")
        await vn.locator("button.consume").click()
        try:
            await expect(vn.locator(".friend-moment.join")).to_contain_text("joined your crew", timeout=3000)
            met = True
        except AssertionError:
            met = False
        check("friends: Pip joins your crew on stage 2", met)
        chapter = vn.get_by_role("dialog", name=re.compile("Chapter 1"))
        try:
            await expect(chapter).to_be_visible(timeout=8000)
            panel_text = vn.get_by_role("region", name="Burger game score")
            muted_during = "muted" in await panel_text.inner_text()
            await vn.keyboard.press("Enter")
            await vn.keyboard.press("Escape")
            await expect(chapter).to_have_count(0, timeout=3000)
            await expect(panel_text).to_contain_text("🔉 45%", timeout=3000)
            read = True
        except AssertionError:
            read = muted_during = False
        check("story: a chapter plays after a level-up, and can be skipped", read)
        check("videos are muted during a chapter and come back after", muted_during and read)

        # Misclicks: spam clicks right after a chapter opens don't skip it; choices sit in the middle
        mc = await new_page(b, keep_game=True)
        await mc.add_init_script("localStorage.setItem('burger.game.v1', JSON.stringify({stage:'play',xp:59,scene:'grill',chapters:[],horror:'ask'}))")
        await mc.goto(BASE + "/", wait_until="networkidle")
        await mc.locator("button.consume").click()
        ch1 = mc.get_by_role("dialog", name=re.compile("Chapter 1"))
        await expect(ch1).to_be_visible(timeout=8000)
        first = await ch1.locator(".text").inner_text()
        for _ in range(12):
            await mc.mouse.click(550, 560)
            await mc.wait_for_timeout(60)
        await mc.wait_for_timeout(1300)
        still = await ch1.count() == 1
        await mc.mouse.click(550, 300)
        await mc.wait_for_timeout(400)
        await mc.mouse.click(550, 300)
        await mc.wait_for_timeout(200)
        moved = await ch1.count() == 1 and (await ch1.locator(".text").inner_text()) != first
        check("story: a burst of spam clicks doesn't skip it; a deliberate click does", still and moved)
        await mc.context.close()

        # The detective game (after stage 1000): the whole case, start to finish
        cs = await new_page(b, keep_game=True)
        await cs.goto(BASE + "/?case=1", wait_until="networkidle")
        det = cs.locator("app-detective")

        async def read_through(page, steps=40):
            for _ in range(steps):
                if not await page.locator("app-novel .novel").count():
                    return "closed"
                if await page.get_by_role("group", name="Nonstop Debate").count():
                    return "debate"
                await page.locator("app-novel .novel").focus()
                await page.keyboard.press("Enter")
                await page.wait_for_timeout(420)
            return "stuck"

        solved = False
        try:
            await expect(det.locator(".detective")).to_be_visible(timeout=5000)
            await cs.wait_for_timeout(1200)
            assert await read_through(cs) == "closed"
            for name in ["The counter", "Behind the freezer", "The manager’s office", "The back alley", "The car park", "Mira"]:
                await det.get_by_role("button", name="Places").click()
                await det.get_by_role("button", name=re.compile(re.escape(name))).click()
                await cs.wait_for_timeout(1100)
                assert await read_through(cs) == "closed"
            await det.get_by_role("button", name=re.compile("Mystery Labyrinth")).click()
            await cs.wait_for_timeout(1100)
            assert await read_through(cs) == "closed"
            duels = {0: "Welded back door", 2: "Time cards", 4: "Warm button"}
            riddles = {1: "CLOCKED IN", 3: "Someone pressing the button"}
            for step in range(6):
                await cs.mouse.click(30, 690)
                await cs.keyboard.down("w")  # walk until the next door is in reach
                await cs.wait_for_timeout(1500)
                for _ in range(40):
                    if await det.locator(".actions .hint").count() == 0:
                        break
                    await cs.wait_for_timeout(200)
                await cs.keyboard.up("w")
                if step in duels:
                    await det.get_by_role("button", name=re.compile("Reasoning Duel")).click()
                    await cs.wait_for_timeout(1100)
                    assert await read_through(cs) == "debate"
                    await cs.wait_for_timeout(800)
                    await cs.get_by_role("group", name="Nonstop Debate").get_by_role("button", name=re.compile(duels[step])).click()
                    await cs.wait_for_timeout(600)
                    assert await read_through(cs) == "closed"
                elif step in riddles:
                    if step == 1:  # a wrong answer first: it costs stamina
                        await det.get_by_role("button", name="CLOCKED OUT").click()
                        await expect(det.locator(".stamina")).to_have_attribute("aria-label", "Stamina 2 of 3")
                    await det.get_by_role("button", name=riddles[step]).click()
                else:
                    for o in ["Tomas starts", "He clocks in", "He calls Mira", "Someone has to"]:
                        await det.get_by_role("button", name=re.compile(o)).click()
                        await cs.wait_for_timeout(200)
                    await cs.wait_for_timeout(1300)
                    assert await read_through(cs) == "closed"
            await expect(det.locator(".closed")).to_be_visible(timeout=3000)
            solved = True
        except (AssertionError, Exception) as e:  # noqa: BLE001 - report, don't crash the run
            import traceback
            print("  case:", type(e).__name__, str(e)[:200], traceback.format_exc().splitlines()[-3:])
        check("detective game: investigate, enter the labyrinth, win the duels, solve the riddles and deduction, close the case", solved)
        await cs.context.close()

        # Stage 33's boss: hold Space to beat it, a card drops, the announcer calls out
        bs = await new_page(b, keep_game=True)
        await bs.add_init_script("localStorage.setItem('burger.game.v1', JSON.stringify({stage:'play',xp:2129,scene:'s32',chapters:['overtime','three-am','the-gate','processing'],horror:'off'}))")
        await bs.goto(BASE + "/", wait_until="networkidle")
        await bs.locator("button.consume").click()
        boss = bs.locator(".challenge.boss")
        try:
            await expect(boss).to_be_visible(timeout=12000)
            await bs.evaluate("document.activeElement && document.activeElement.blur()")
            await bs.keyboard.down("Space")
            await expect(bs.locator(".challenge.boss.won")).to_be_visible(timeout=20000)
            await bs.keyboard.up("Space")
            await expect(bs.locator(".card-drop")).to_contain_text(re.compile("epic|legendary"), timeout=3000)
            beaten = True
        except AssertionError:
            beaten = False
            await bs.keyboard.up("Space")
        check("stage events: a boss on stage 33, beaten by holding Space, drops a card", beaten)
        await bs.context.close()

        # Hold Space: presses Consume over and over
        sp = await new_page(b, keep_game=True)
        await sp.add_init_script("if (!localStorage.getItem('burger.game.v1')) localStorage.setItem('burger.game.v1', JSON.stringify({stage:'play',xp:0,scene:'grill',chapters:['overtime','three-am','the-gate','processing'],horror:'off'}))")
        await sp.goto(BASE + "/", wait_until="networkidle")
        await sp.locator("main h1").click()
        await sp.keyboard.down("Space")
        await sp.wait_for_timeout(1000)
        await sp.keyboard.up("Space")
        presses = await sp.evaluate("JSON.parse(localStorage.getItem('burger.game.v1')).presses")
        scrolled = await sp.evaluate("scrollY")
        check("holding Space spams the Consume button (and doesn't scroll)", presses >= 8 and scrolled == 0, f"{presses} presses")
        # Press and hold the button itself (mouse): repeats; a tap is one press
        btn2 = sp.locator("button.consume")
        bb = await btn2.bounding_box()
        cx, cy = bb["x"] + bb["width"] / 2, bb["y"] + bb["height"] / 2
        before = await sp.evaluate("JSON.parse(localStorage.getItem('burger.game.v1')).presses")
        await sp.mouse.move(cx, cy)
        await sp.mouse.down()
        await sp.mouse.up()
        await sp.wait_for_timeout(400)
        tapped = await sp.evaluate("JSON.parse(localStorage.getItem('burger.game.v1')).presses") - before
        await sp.mouse.down()
        await sp.wait_for_timeout(1300)
        await sp.mouse.up()
        held = await sp.evaluate("JSON.parse(localStorage.getItem('burger.game.v1')).presses") - before - tapped
        check("holding the button down spams it; a tap is one press", tapped == 1 and held >= 8, f"tap {tapped}, held {held}")
        await sp.context.close()
        await vn.context.close()
        vn = await new_page(b, keep_game=True)
        await vn.add_init_script("localStorage.setItem('burger.game.v1', JSON.stringify({stage:'play',xp:279,scene:'desk',chapters:['overtime','three-am'],horror:'ask'}))")
        await vn.goto(BASE + "/", wait_until="networkidle")
        await vn.locator("button.consume").click()
        try:
            await expect(vn.get_by_role("alertdialog", name="Before you go on")).to_be_visible(timeout=8000)
            await vn.get_by_role("button", name="Keep it light").click()
            await expect(vn.locator(".novel")).to_have_count(0, timeout=3000)
            noted = True
        except AssertionError:
            noted = False
        check("story: asks before turning dark, and 'Keep it light' is respected", noted)
        await vn.context.close()

        # 1000 stages: a new reference each, zodiac decans, the ritual behind, jump to any stage
        all_seen = "['overtime','three-am','the-gate','processing','labyrinth']"
        st = await new_page(b, keep_game=True)
        await st.add_init_script("localStorage.setItem('burger.game.v1', JSON.stringify({stage:'play',xp:14854,scene:'s120',chapters:%s.concat(['trial-clocked-out']),horror:'on'}))" % all_seen)
        await st.goto(BASE + "/", wait_until="networkidle")
        panel = st.get_by_role("region", name="Burger game score")
        await expect(panel).to_contain_text("STAGE 120/1000", timeout=5000)
        check("a generated stage: themed name, its sign and decan, the ritual in the back",
              await st.locator("app-scene .ritual.tier-2 .candle").count() == 9
              and await st.locator("app-scene .ritual text").count() == 12
              and "decan" in await panel.inner_text())
        await panel.get_by_role("button", name=re.compile("Shop")).click()
        shop = st.get_by_role("dialog", name="Burger Shop")
        await shop.get_by_label(re.compile("Jump to stage")).fill("37")
        await shop.get_by_role("button", name="Go", exact=True).first.click()
        await st.keyboard.press("Escape")
        try:
            await expect(panel).to_contain_text("STAGE 37/1000", timeout=3000)
            jumped = True
        except AssertionError:
            jumped = False
        check("the shop jumps to any stage reached", jumped)
        # Stage 120 is deep enough for the WebGL floor and 3D burgers; 37 is still mostly 2D
        gl = await st.evaluate("document.documentElement.dataset.gl || ''")
        drawn = await st.evaluate("""() => new Promise(r => requestAnimationFrame(() => {
            const c = document.querySelector('app-webgl-stage canvas');
            const g = c && c.getContext('webgl2');
            if (!g) return r(-1);
            const px = new Uint8Array(4 * 64 * 64);
            g.readPixels(Math.floor(c.width / 2) - 32, Math.floor(c.height * 0.15), 64, 64, g.RGBA, g.UNSIGNED_BYTE, px);
            let lit = 0; for (let i = 3; i < px.length; i += 4) if (px[i] > 0) lit++;
            r(lit);
        }))""")
        check("WebGL stage: the site has started turning into WebGL", gl == "webgl2" and drawn != 0, f"{gl} {drawn}")
        gear = st.get_by_role("button", name="Open settings")
        chrome_gone = (await gear.is_visible()
                       and not await st.locator("app-footer").is_visible()
                       and not await st.locator("app-header .brand").is_visible()
                       and await st.locator("main h1").count() == 1)
        await gear.click()
        menu = st.get_by_role("navigation", name="Secret menu")
        await expect(menu.get_by_role("heading", name="settings")).to_be_visible(timeout=3000)
        await menu.get_by_role("button", name=re.compile("credits")).click()
        await expect(st.locator("app-footer")).to_be_visible(timeout=3000)
        check("late stages: header, title and footer gone, menu became Settings, credits one click away", chrome_gone)
        await st.keyboard.press("Escape")
        check("friends made along the way show in the crew, with hearts",
              await st.get_by_role("list", name="Your crew").get_by_role("listitem").count() == 6)
        await st.context.close()

        # A Danganronpa-style class trial: shoot the weak point with the right truth bullet
        tr = await new_page(b, keep_game=True)
        await tr.add_init_script("localStorage.setItem('burger.game.v1', JSON.stringify({stage:'play',xp:13008,scene:'s110',chapters:%s,horror:'on'}))" % all_seen)
        await tr.goto(BASE + "/", wait_until="networkidle")
        for _ in range(4):
            await tr.locator("button.consume").click()
        trial = tr.get_by_role("dialog", name=re.compile("Chapter 7"))
        debate = tr.get_by_role("group", name="Nonstop Debate")
        try:
            await expect(trial).to_be_visible(timeout=8000)
            await tr.wait_for_timeout(1100)  # story input waits a moment after opening
            for _ in range(16):
                if await debate.count():
                    break
                await trial.click(position={"x": 30, "y": 300})
                await tr.wait_for_timeout(450)  # deliberate clicks, not a spam burst
            await expect(debate.locator("mark")).to_have_text("clocked out on time")
            await tr.wait_for_timeout(800)
            await debate.get_by_role("button", name=re.compile("A ledger of names")).click()
            await tr.wait_for_timeout(450)
            await expect(debate.locator(".miss")).to_contain_text("wrong", timeout=2000)
            await debate.get_by_role("button", name=re.compile("3:33")).click()
            await expect(debate).to_have_count(0, timeout=2000)
            await expect(trial).to_contain_text("No, that", timeout=3000)
            tried = True
        except AssertionError:
            tried = False
        check("class trial: a wrong bullet bounces, the right one breaks the statement", tried)
        await tr.context.close()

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
            await ax.goto(BASE + "/?case=1", wait_until="networkidle")
            await ax.wait_for_timeout(1300)
            await ax.keyboard.press("Escape")
            await ax.wait_for_timeout(500)
            await axe("detective game")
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
