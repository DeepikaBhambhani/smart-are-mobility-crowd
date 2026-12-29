"""Optional module smoke: run public-demo Vite preview on port 4173."""
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or None,args=["--no-sandbox"])
    page=browser.new_page(viewport={"width":1280,"height":900})
    page.goto("http://localhost:4173/")
    page.get_by_role("heading",name="Packed at 10:00 and 15:00").wait_for()
    page.locator(".where select").nth(1).select_option("holiday")
    page.get_by_role("button",name="Smart mobility").click()
    page.get_by_role("heading",name="Smart mobility").wait_for()
    assert page.locator(".where select").nth(1).input_value()=="holiday"
    page.get_by_role("button",name="Svenska").click()
    page.get_by_role("heading",name="Smart mobilitet").wait_for()
    browser.close()
