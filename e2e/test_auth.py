"""End-to-end auth tests against a running site whose SUPABASE_URL points at
mock_gotrue.py (http://localhost:54321). Run: python e2e/test_auth.py

Env: BASE_URL (default http://127.0.0.1:8080), BROWSER_CHANNEL (e.g. "chrome";
default: Playwright's bundled Chromium).
"""
import asyncio, json, os, sys, urllib.request
from playwright.async_api import async_playwright

BASE = os.environ.get("BASE_URL", "http://127.0.0.1:8080")
CHANNEL = os.environ.get("BROWSER_CHANNEL") or None
ARGS = ["--no-sandbox"] if hasattr(os, "geteuid") and os.geteuid() == 0 else []
results = []


def check(name, cond, detail=""):
    results.append((name, bool(cond)))
    print(("PASS " if cond else "FAIL ") + name + (f"  [{detail}]" if detail and not cond else ""))


def mock_log():
    return json.load(urllib.request.urlopen("http://127.0.0.1:54321/__log"))


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel=CHANNEL, args=ARGS)
        ctx = await b.new_context()
        pg = await ctx.new_page()
        problems, requests = [], []
        pg.on("console", lambda m: problems.append(f"{m.type}: {m.text}") if m.type == "error" else None)
        pg.on("pageerror", lambda e: problems.append(f"pageerror: {e}"))
        pg.on("request", lambda r: requests.append(r.url))
        await ctx.add_init_script("document.addEventListener('securitypolicyviolation', e => console.error('CSP VIOLATION', e.violatedDirective, e.blockedURI))")

        auth_btn = pg.locator("mat-toolbar button.mat-mdc-unelevated-button")
        email = pg.locator("input[formcontrolname=email]")
        pw = pg.locator("input[formcontrolname=password]")
        msg = pg.locator("mat-dialog-container .message")
        err = pg.locator("mat-dialog-container mat-error")
        dlg = pg.locator("mat-dialog-container")

        async def btn(text):
            await pg.locator("mat-dialog-container button", has_text=text).click()

        async def ready():  # wait out the client-side cool-down
            await pg.locator("mat-dialog-container button[disabled]").first.wait_for(state="detached", timeout=5000)

        async def open_dialog():
            await auth_btn.click()
            await dlg.wait_for()

        await pg.goto(BASE, wait_until="networkidle")
        check("header shows Login once Supabase is configured", (await auth_btn.inner_text()).strip() == "Login")
        check("login dialog code not downloaded before it is needed",
              not any("open-login-dialog" in r for r in requests))

        # 1. legacy short password can sign in
        await open_dialog()
        await email.fill("old@example.com"); await pw.fill("short1"); await btn("Sign in")
        await dlg.wait_for(state="detached", timeout=5000)
        check("legacy 6-char password signs in", (await auth_btn.inner_text()).strip() == "Logout")

        # 2. session survives reload
        await pg.reload(wait_until="networkidle"); await pg.wait_for_timeout(500)
        check("session persists across reload", (await auth_btn.inner_text()).strip() == "Logout")

        # 3. logout
        await auth_btn.click(); await pg.wait_for_timeout(500)
        check("logout returns to Login", (await auth_btn.inner_text()).strip() == "Login")
        check("logout called the server", any(e["path"] == "/auth/v1/logout" for e in mock_log()))

        # 4. wrong password
        await open_dialog()
        await email.fill("old@example.com"); await pw.fill("wrongpassword"); await btn("Sign in")
        await msg.wait_for()
        check("wrong password: generic message", await msg.inner_text() == "Invalid email or password.", await msg.inner_text())
        check("password field cleared after attempt", await pw.input_value() == "")

        # 5. unconfirmed
        await ready(); await pw.fill("longenough1"); await email.fill("confirm@example.com"); await btn("Sign in")
        await pg.wait_for_timeout(700)
        check("unconfirmed email: asks to confirm", "confirm your email" in await msg.inner_text(), await msg.inner_text())

        # 6. rate limited
        await ready(); await email.fill("ratelimit@example.com"); await pw.fill("whatever123"); await btn("Sign in")
        await pg.wait_for_timeout(700)
        check("rate limit: says to wait", "Too many attempts" in await msg.inner_text(), await msg.inner_text())

        # 7. sign-up with short password blocked client-side
        n_before = len(mock_log())
        await ready(); await email.fill("new@example.com"); await pw.fill("abc12345"); await btn("Sign up")
        await pg.wait_for_timeout(300)
        check("sign-up short password: inline error", "at least 10" in (await err.inner_text()), await err.all_inner_texts())
        check("sign-up short password: no request sent", len(mock_log()) == n_before)

        # 8/9. sign-up new vs existing email look identical
        await pw.fill("longpassword1"); await btn("Sign up"); await pg.wait_for_timeout(700)
        new_msg = await msg.inner_text()
        await ready(); await email.fill("old@example.com"); await pw.fill("longpassword1"); await btn("Sign up")
        await pg.wait_for_timeout(700)
        check("sign-up: same message for new and existing emails", new_msg == await msg.inner_text() and "confirmation link" in new_msg, new_msg)

        # 10. forgot password (also stores the PKCE verifier for recovery)
        await ready(); await email.fill("old@example.com"); await btn("Forgot password")
        await pg.wait_for_timeout(700)
        check("forgot password: generic message", "If an account exists" in await msg.inner_text(), await msg.inner_text())
        await pg.keyboard.press("Escape"); await dlg.wait_for(state="detached")

        # 11. recovery link
        await pg.goto(BASE + "/?code=recovery-code-123", wait_until="networkidle")
        await dlg.wait_for(timeout=5000)
        title = await pg.locator("mat-dialog-container h2").inner_text()
        check("recovery link opens 'Choose a new password'", title == "Choose a new password", title)
        check("recovery: code removed from address bar", "code=" not in pg.url, pg.url)
        check("recovery: header offers 'Set new password'", (await auth_btn.inner_text()).strip() == "Set new password")
        await pw.fill("short1"); await btn("Save password"); await pg.wait_for_timeout(300)
        check("recovery: new password must be 10+", "at least 10" in await err.inner_text())
        await pw.fill("brandnewpass1"); await btn("Save password")
        await dlg.wait_for(state="detached", timeout=5000)
        check("recovery: password saved and dialog closed", (await auth_btn.inner_text()).strip() == "Logout")
        await auth_btn.click(); await pg.wait_for_timeout(400)
        await open_dialog(); await email.fill("old@example.com"); await pw.fill("brandnewpass1"); await btn("Sign in")
        await dlg.wait_for(state="detached", timeout=5000)
        check("can sign in with the new password", (await auth_btn.inner_text()).strip() == "Logout")
        await auth_btn.click(); await pg.wait_for_timeout(400)

        # 12. cancel recovery
        await open_dialog(); await email.fill("old@example.com"); await btn("Forgot password"); await pg.wait_for_timeout(600)
        await pg.goto(BASE + "/?code=recovery-code-456", wait_until="networkidle"); await dlg.wait_for(timeout=5000)
        await btn("Cancel and sign out"); await dlg.wait_for(state="detached", timeout=5000); await pg.wait_for_timeout(300)
        check("cancel recovery signs out", (await auth_btn.inner_text()).strip() == "Login")

        # 13. auth server down
        urllib.request.urlopen(urllib.request.Request("http://127.0.0.1:54321/__shutdown", method="POST")); await pg.wait_for_timeout(300)
        await open_dialog(); await email.fill("old@example.com"); await pw.fill("brandnewpass1"); await btn("Sign in")
        await msg.wait_for(timeout=15000)
        check("server down: says it can't reach the server", "Can't reach" in await msg.inner_text(), await msg.inner_text())

        problems = [x for x in problems if "Failed to load resource" not in x and "youtube" not in x]
        check("no CSP violations or page errors", not problems, problems)
        await b.close()
    failed = [n for n, ok in results if not ok]
    print(f"\n{len(results) - len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)


asyncio.run(main())
