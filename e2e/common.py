"""Shared helpers for the browser tests.

The tests never load the real YouTube: every youtube-nocookie.com request gets
a tiny stand-in page. That keeps runs identical everywhere (CI runners can reach
YouTube, sandboxes often can't) and immune to YouTube's own console errors,
ads, consent screens and bot checks. The stand-in deliberately logs an error and
throws, so the tests also prove that third-party noise is ignored.
"""

import os, traceback
from contextlib import asynccontextmanager

YOUTUBE = "https://www.youtube-nocookie.com/**"
# When set (CI does), screenshots of every open page are saved here on failure.
SCREENSHOT_DIR = os.environ.get("SCREENSHOT_DIR")
# E2E_CPU_THROTTLE=4 slows the page's CPU 4x (Chromium only), to shake out timing races.
CPU_THROTTLE = float(os.environ.get("E2E_CPU_THROTTLE") or 0)
_pages = []
YOUTUBE_STUB = """<!doctype html><html><head><title>YouTube stand-in</title></head>
<body style="margin:0;background:#000;color:#fff;font:14px sans-serif">
<p>YouTube stand-in for tests</p>
<script>
  console.error("stub: third-party console noise");
  setTimeout(() => { throw new Error("stub: youtube-nocookie uncaught error"); });
</script></body></html>"""

SKIP_INTRO = "try { sessionStorage.setItem('burger.intro.seen', '1') } catch (e) {}"
# Most tests click through many clips; the commercial breaks have their own test.
NO_ADS = "try { if (!localStorage.getItem('burger.ads')) localStorage.setItem('burger.ads', 'off') } catch (e) {}"
# Same for pile-up (videos popping out into windows): off unless a test asks for it.
NO_PILEUP = "try { if (!localStorage.getItem('burger.pileup')) localStorage.setItem('burger.pileup', 'off') } catch (e) {}"
# And the burger game (its onboarding and story would get in the way of other tests).
NO_GAME = "try { if (!localStorage.getItem('burger.game.v1')) localStorage.setItem('burger.game.v1', JSON.stringify({stage: 'off'})) } catch (e) {}"

# Logged from our own top-level page only (not from third-party frames).
CSP_LISTENER = (
    "if (window.top === window) document.addEventListener('securitypolicyviolation', "
    "e => console.error('CSP VIOLATION', e.violatedDirective, e.blockedURI))"
)


def annotate(title, detail=""):
    """On GitHub Actions, show a failure in the run summary instead of a bare "Error:"."""
    if os.environ.get("GITHUB_ACTIONS") != "true":
        return
    clean = lambda t: str(t).replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A")  # noqa: E731
    print(f"::error title={clean(title).replace(',', '%2C').replace(':', '%3A')}::{clean(detail or title)[:2000]}")


async def stub_youtube(context):
    async def fulfil(route):
        await route.fulfill(status=200, content_type="text/html", body=YOUTUBE_STUB)

    await context.route(YOUTUBE, fulfil)


async def new_page(browser, keep_intro=False, keep_ads=False, keep_pileup=False, keep_game=False, **context_options):
    """A page in a fresh context with YouTube stubbed and the CSP listener installed.
    The start-up intro (once per session) is skipped unless keep_intro is set, and
    commercial breaks are off unless keep_ads is set."""
    context = await browser.new_context(**context_options)
    await stub_youtube(context)
    await context.add_init_script(CSP_LISTENER)
    if not keep_intro:
        await context.add_init_script(SKIP_INTRO)
    if not keep_ads:
        await context.add_init_script(NO_ADS)
    if not keep_pileup:
        await context.add_init_script(NO_PILEUP)
    if not keep_game:
        await context.add_init_script(NO_GAME)
    page = await context.new_page()
    if CPU_THROTTLE > 1:
        cdp = await context.new_cdp_session(page)
        await cdp.send("Emulation.setCPUThrottlingRate", {"rate": CPU_THROTTLE})
    _pages.append(page)
    return page


async def screenshots(prefix):
    """Saves a full-page screenshot of every page opened with new_page()."""
    if not SCREENSHOT_DIR:
        return
    os.makedirs(SCREENSHOT_DIR, exist_ok=True)
    for i, page in enumerate(_pages):
        if page.is_closed():
            continue
        path = os.path.join(SCREENSHOT_DIR, f"{prefix}-{i}.png")
        try:
            await page.screenshot(path=path, full_page=True, timeout=5000)
            print(f"screenshot: {path} ({page.url})")
        except Exception as err:  # noqa: BLE001 - best effort while already failing
            print(f"screenshot failed for {page.url}: {err}")


def run(main, name):
    """Runs a test's main() so that any crash, even before the browser starts
    (e.g. the server isn't up), is reported clearly and annotated on GitHub."""
    import asyncio, sys
    try:
        asyncio.run(main())
    except SystemExit:
        raise
    except BaseException as err:  # noqa: BLE001
        print(f"FAIL {name} crashed: {type(err).__name__}: {err}")
        traceback.print_exc()
        annotate(f"e2e {name} crashed: {type(err).__name__}", f"{err}\n\n{traceback.format_exc(limit=4)}")
        sys.exit(1)


@asynccontextmanager
async def failure_shots(prefix):
    """Wrap a test's browser work: on a crash, print where and keep screenshots."""
    try:
        yield
    except BaseException:
        print(f"FAIL {prefix}: the test crashed:")
        traceback.print_exc()
        await screenshots(prefix)  # run() annotates the crash
        raise


def watch_problems(page, base, problems):
    """Collect console errors and uncaught exceptions that come from the site itself."""

    def on_console(msg):
        if msg.type != "error":
            return
        url = (msg.location or {}).get("url", "")
        if url and not url.startswith(base):
            return  # another origin's frame (e.g. the YouTube player)
        if "Failed to load resource" in msg.text:
            return  # network noise (blocked hosts in sandboxes); real failures fail other checks
        problems.append(f"console.error: {msg.text}")

    def on_page_error(err):
        stack = getattr(err, "stack", "") or ""
        if "youtube-nocookie.com" in stack or "youtube-nocookie" in str(err):
            return
        problems.append(f"pageerror: {err}")

    page.on("console", on_console)
    page.on("pageerror", on_page_error)
