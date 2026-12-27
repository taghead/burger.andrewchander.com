"""End-to-end tests of the /login page against a running site whose SUPABASE_URL
points at mock_gotrue.py (http://localhost:54321). There is no video API in this
setup, so a successful sign-in ends at "the admin API isn't running".
Run: python e2e/test_auth.py

Env: BASE_URL (default http://127.0.0.1:8080), BROWSER_CHANNEL (e.g. "chrome";
default: Playwright's bundled Chromium), SCREENSHOT_DIR (optional).
"""
import asyncio, json, os, sys, urllib.request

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


def mock_log():
    return json.load(urllib.request.urlopen("http://127.0.0.1:54321/__log"))


async def main():
    async with async_playwright() as p, failure_shots("auth"):
        b = await p.chromium.launch(channel=CHANNEL, args=ARGS)
        pg = await new_page(b)
        problems = []
        watch_problems(pg, BASE, problems)

        email = pg.locator("input[formcontrolname=email]")
        pw = pg.locator("input[formcontrolname=password]")
        msg = pg.locator(".card .message")
        err = pg.locator("mat-error")
        heading = pg.locator(".card h1")

        async def btn(text):
            await pg.get_by_role("button", name=text, exact=True).click()

        async def ready():  # wait out the client-side cool-down
            await pg.locator(".card button[disabled]").first.wait_for(state="detached", timeout=5000)

        async def shows(locator, text, timeout=10000):
            """Waits for the text to appear (pages re-render asynchronously after each click)."""
            try:
                await expect(locator.first).to_contain_text(text, timeout=timeout)
                return True
            except AssertionError:
                return False

        # The public site has no sign-in button at all.
        await pg.goto(BASE, wait_until="networkidle")
        check("public header has no sign-in button",
              await pg.locator("mat-toolbar").get_by_role("button", name="Login").count() == 0)

        await pg.goto(BASE + "/login", wait_until="networkidle")
        check("/login shows the admin sign-in", await shows(heading, "Admin sign in"))
        check("no sign-up offered", await pg.get_by_role("button", name="Sign up").count() == 0)

        # 1. wrong password: generic message, password cleared
        await email.fill("old@example.com"); await pw.fill("wrongpassword"); await btn("Sign in")
        check("wrong password: generic message", await shows(msg, "Invalid email or password."))
        check("password field cleared after attempt", await pw.input_value() == "")

        # 2. unconfirmed / rate limited
        await ready(); await email.fill("confirm@example.com"); await pw.fill("longenough1"); await btn("Sign in")
        await expect(msg).to_contain_text("confirm your email")
        check("unconfirmed email: asks to confirm", True)
        await ready(); await email.fill("ratelimit@example.com"); await pw.fill("whatever123"); await btn("Sign in")
        await expect(msg).to_contain_text("Too many attempts")
        check("rate limit: says to wait", True)

        # 3. a legacy short password can still sign in; without the API it says so
        await ready(); await email.fill("old@example.com"); await pw.fill("short1"); await btn("Sign in")
        alert = pg.get_by_role("alert")
        check("signed in, but no admin API here: clear message",
              await shows(alert, "admin API isn't running"), await alert.all_inner_texts())
        await pg.reload(wait_until="networkidle")
        check("session persists across reload", await shows(alert, "admin API"))
        await btn("Sign out")
        check("sign out returns to the sign-in form", await shows(heading, "Admin sign in"))
        check("sign out called the server", any(e["path"] == "/auth/v1/logout" for e in mock_log()))

        # 4. forgot password: generic message, reset link comes back to /login
        await btn("Forgot password")
        await expect(pw).to_have_count(0)
        check("forgot-password form hides the password", True)
        await email.fill("old@example.com"); await btn("Send reset link")
        check("forgot password: generic message", await shows(msg, "If an account exists"))
        recover = [e for e in mock_log() if e["path"] == "/auth/v1/recover"]
        check("reset link points at /login", recover and "/login" in json.dumps(recover[-1]), recover[-1:] if recover else None)

        # 5. following the reset link
        await pg.goto(BASE + "/login?code=recovery-code-123", wait_until="networkidle")
        check("reset link opens 'Choose a new password'", await shows(heading, "Choose a new password"))
        check("reset: code removed from the address bar", "code=" not in pg.url, pg.url)
        await pw.fill("short1"); await btn("Save password")
        check("reset: new password must be 10+", await shows(err, "at least 10"))
        await pw.fill("brandnewpass1"); await btn("Save password")
        await expect(pg.get_by_role("alert")).to_contain_text("admin API", timeout=10000)
        check("reset: password saved, then signed in", True)
        await btn("Sign out")
        await ready(); await email.fill("old@example.com"); await pw.fill("brandnewpass1"); await btn("Sign in")
        await expect(pg.get_by_role("alert")).to_contain_text("admin API", timeout=10000)
        check("can sign in with the new password", True)
        await btn("Sign out")

        # 6. cancelling a reset signs out
        await btn("Forgot password"); await email.fill("old@example.com"); await btn("Send reset link")
        await msg.wait_for()
        await pg.goto(BASE + "/login?code=recovery-code-456", wait_until="networkidle")
        await expect(heading).to_have_text("Choose a new password")
        await btn("Cancel and sign out")
        check("cancel reset signs out", await shows(heading, "Admin sign in"))

        # 7. auth server down
        urllib.request.urlopen(urllib.request.Request("http://127.0.0.1:54321/__shutdown", method="POST"))
        await pg.wait_for_timeout(300)
        await email.fill("old@example.com"); await pw.fill("brandnewpass1"); await btn("Sign in")
        check("server down: says it can't reach the server", await shows(msg, "Can't reach", 15000))

        check("no CSP violations or page errors from the site", not problems, problems)
        if any(not ok for _, ok in results):
            await screenshots("auth")
        await b.close()
    failed = [n for n, ok in results if not ok]
    print(f"\n{len(results) - len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)


run(main, "auth")
