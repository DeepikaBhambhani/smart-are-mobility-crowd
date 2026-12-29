"""Clicks through the running app. Start the backend and `npm run dev` first."""

import os

from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or None, args=["--no-sandbox"])
    page = browser.new_page(viewport={"width": 1280, "height": 900})
    page.goto("http://localhost:5173/")
    page.get_by_role("heading", name="High-season planning", exact=True).wait_for()
    page.get_by_role("heading", name="The next 7 days").wait_for()
    page.get_by_role("button", name="Business").click()
    page.get_by_role("button", name="Storm").click()
    page.get_by_text("The big lifts by Åre village may stop").wait_for()
    page.get_by_role("heading", name="Staff and stock for lunch", exact=True).wait_for()
    page.get_by_text("No lifts expected here").first.wait_for()
    page.get_by_text("Show every hour in a table").click()
    page.get_by_role("cell", name="08:00").wait_for()
    page.get_by_role("button", name="Visitor").click()
    page.get_by_label("Area").select_option("slopes")
    page.get_by_role("heading", name="The big lifts by Åre village may stop").wait_for()
    page.get_by_role("button", name="See how to get around").click()
    page.get_by_role("heading", name="Getting around", exact=True).wait_for()
    page.get_by_role("heading", name="Ways to travel").wait_for()
    page.get_by_role("button", name="Byt till svenska").click()
    page.get_by_role("button", name="Planera högsäsongen").click()
    page.get_by_role("heading", name="Planera högsäsongen").wait_for()
    browser.close()
