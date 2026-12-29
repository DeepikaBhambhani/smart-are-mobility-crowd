"""Clicks through the running app. Start the backend and `npm run dev` first."""
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or None, args=["--no-sandbox"])
    page = browser.new_page(viewport={"width": 1280, "height": 900})
    page.goto("http://localhost:5173/")
    page.get_by_role("heading", name="Getting around", exact=True).wait_for()
    page.get_by_label("Area").select_option("slopes")
    page.get_by_role("button", name="Storm").click()
    page.get_by_role("heading", name="Most lifts by Åre village are stopped").wait_for()
    page.get_by_role("button", name="High-season planning").click()
    page.get_by_role("heading", name="Visitors hour by hour").wait_for()
    page.get_by_role("heading", name="Staff and stock for lunch", exact=True).wait_for()
    page.get_by_text("No lifts run here").first.wait_for()
    page.get_by_role("button", name="Byt till svenska").click()
    page.get_by_role("heading", name="Planera högsäsongen").wait_for()
    browser.close()
