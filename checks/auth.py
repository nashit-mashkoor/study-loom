"""Run against the mock build described in README.md. No external requests."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import time
html = Path("dist/index.html").read_text()
assert "mock.supabase.co" in html
user = dict(id="00000000-0000-0000-0000-000000000001",email="test@example.org",aud="authenticated",role="authenticated",app_metadata={},user_metadata={})
origin="https://studyloom.test"
calls=[]
def respond(route):
    r=route.request
    if r.url.startswith(origin+"/"):
        return route.fulfill(content_type="text/html",body=html)
    if not r.url.startswith("https://mock.supabase.co/"):
        return route.abort()
    if r.method!="OPTIONS":
        calls.append((r.method,r.url.split("?")[0]))
    route.fulfill(json=[] if "/rest/" in r.url and r.method=="GET" else [{"revision":1}] if "/rest/" in r.url else user,headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"GET, POST, PUT, PATCH, OPTIONS","Access-Control-Allow-Headers":"*"})
with sync_playwright() as w:
    import os
    b=w.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    p=b.new_page()
    p.set_default_timeout(30000)
    p.route("**/*",respond)
    errors=[]
    p.on("pageerror",lambda e:errors.append(e))
    p.goto(origin)
    p.get_by_text("Sign up",exact=True).click()
    p.locator("#email").fill(user["email"])
    p.locator("#password").fill("test-long-password")
    p.locator("#confirm").fill("invalid-long-password")
    p.get_by_text("Create account",exact=True).click()
    p.get_by_role("alert").wait_for()
    assert not calls
    p.locator("#confirm").fill("test-long-password")
    p.get_by_text("Create account",exact=True).click()
    p.get_by_text("Check your email").wait_for()
    assert calls[-1][1].endswith("/signup")
    p.get_by_text("Back to sign in").click()
    p.get_by_text("Forgot password?").click()
    p.locator("#email").fill(user["email"])
    p.get_by_text("Send reset link").click()
    p.get_by_text("Check your email").wait_for()
    assert calls[-1][1].endswith("/recover")
    p.goto(origin+"/#error=access_denied&error_code=otp_expired")
    p.get_by_role("alert").wait_for()
    p.goto(origin+"/forgot-password")
    p.goto(origin+"/#access_token=test&refresh_token=mock&token_type=bearer&expires_in=3600&type=recovery")
    p.get_by_text("Choose a new password").wait_for()
    assert "access_token" not in p.url
    p.locator("#password").fill("new-test-long-password")
    p.locator("#confirm").fill("new-test-long-password")
    p.get_by_text("Save new password").click()
    p.locator(".daily").wait_for()
    assert ("PUT","https://mock.supabase.co/auth/v1/user") in calls
    assert not errors,errors
    print("PASS signup, recovery, invalid link, password update")
    b.close()
