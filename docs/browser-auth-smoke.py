"""Optional: start login-enabled Vite and FastAPI; use a disposable AUTH_DB_PATH.
Requires Playwright and Chromium. Creates a fictional temporary test user."""
import os
import secrets
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or None, args=["--no-sandbox"])
    page = browser.new_page()
    user = "test-" + secrets.token_hex(5)
    password = secrets.token_urlsafe(24)
    page.goto("http://localhost:5173/")
    page.get_by_role("button", name="Sign in").click()
    page.get_by_role("button", name="New here? Create an account").click()
    page.locator(".auth-form input").nth(0).fill(user)
    page.locator(".auth-form input").nth(1).fill(password)
    page.get_by_role("button", name="Create account", exact=True).click()
    page.get_by_role("button", name="Sign out").wait_for()
    page.reload()
    page.get_by_role("button", name="Sign out").click()
    page.get_by_role("button", name="Sign in").click()
    page.locator(".auth-form input").nth(0).fill(user)
    page.locator(".auth-form input").nth(1).fill(password)
    page.locator("form").get_by_role("button", name="Sign in").click()
    page.get_by_role("button", name="Sign out").wait_for()
    browser.close()
