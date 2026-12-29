"""Clicks through the running app. Start the backend and `npm run dev` first."""

import os

from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or None, args=["--no-sandbox"])
    page = browser.new_page(viewport={"width": 1280, "height": 900})
    page.goto("http://localhost:5173/")
    page.get_by_role("heading", name="High-season planning", exact=True).wait_for()
    page.get_by_role("heading", name="The next 7 days").wait_for()
    assert page.get_by_role("button", name="Sign in").count() == 0
    assert page.get_by_role("heading", name="Ask a question").count() == 0
    page.get_by_role("button", name="My business").click()
    page.get_by_role("button", name="Storm").click()
    page.get_by_text("The big lifts by Åre village may stop").wait_for()
    page.get_by_role("heading", name="Staff and stock for lunch", exact=True).wait_for()
    page.get_by_text("No lifts expected here").wait_for()
    page.get_by_label("My business").select_option("village")
    page.get_by_text("Offer takeaway or a longer lunch").wait_for()
    page.get_by_text("Show every hour in a table").click()
    page.get_by_role("cell", name="08:00").wait_for()
    page.get_by_role("button", name="Municipality").click()
    page.get_by_role("heading", name="Plan for the municipality").wait_for()
    page.get_by_role("heading", name="Lunch in all restaurants").wait_for()
    page.get_by_text("Tell visitors early").first.wait_for()
    page.get_by_role("button", name="Visitors and residents").click()
    page.get_by_label("Area").select_option("slopes")
    page.get_by_role("heading", name="Crowd forecast: Ski access area").wait_for()
    page.get_by_role("heading", name="The big lifts by Åre village may stop").wait_for()
    page.get_by_role("link", name="Parking and roads").click()
    page.get_by_role("heading", name="Parking and roads").wait_for()
    page.get_by_text("Park for free in Duved or Tegefjäll and ski there").wait_for()
    page.get_by_role("heading", name="Last bus back").wait_for()
    page.get_by_role("link", name="Lifts").click()
    page.get_by_text("SkiStar decides which lifts run").wait_for()
    page.locator("#lifts summary").get_by_text("Lifts on ").wait_for()
    page.get_by_role("link", name="How we count").click()
    page.get_by_role("button", name="1 Mar to 7 Mar").click()
    page.get_by_text("Based on: winter break in Stockholm").wait_for()
    page.get_by_label("Date").fill("2027-03-20")
    page.get_by_text("We only have bus times up to 13 March").wait_for()
    page.get_by_role("button", name="Byt till svenska").click()
    page.get_by_role("heading", name="Planera högsäsongen").wait_for()
    browser.close()
