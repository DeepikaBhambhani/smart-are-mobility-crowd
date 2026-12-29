"""Optional module smoke: run public-demo Vite preview on port 4173."""
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or None,args=["--no-sandbox"])
    page=browser.new_page(viewport={"width":1280,"height":900})
    page.goto("http://localhost:4173/")
    page.get_by_role("heading",name="Smart Mobility",exact=True).wait_for()
    page.get_by_label("Day type").select_option("holiday")
    page.get_by_role("button",name="Change language").click()
    page.get_by_role("heading",name="Smart mobilitet",exact=True).wait_for()
    assert page.get_by_label("Dagtyp").input_value()=="holiday"
    browser.close()
