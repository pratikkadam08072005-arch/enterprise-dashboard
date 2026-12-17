"""Checks that no page scrolls horizontally at 320, 360, 768, 1024 and 1440px, in light and dark themes.
Usage: pip install playwright && playwright install chromium && python3 tests/overflow-check.py
Also saves screenshots to docs/screenshots/."""
import pathlib, sys
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGES = ["index.html", "pages/users.html", "pages/settings.html"]
SIZES = [(320, 640), (360, 740), (768, 1024), (1024, 768), (1440, 900)]
SHOTS = ROOT / "docs" / "screenshots"
SHOTS.mkdir(parents=True, exist_ok=True)
failures = 0

with sync_playwright() as p:
    browser = p.chromium.launch()
    for theme in ("light", "dark"):
        for page_path in PAGES:
            for w, h in SIZES:
                ctx = browser.new_context(viewport={"width": w, "height": h}, color_scheme=theme)
                page = ctx.new_page()
                page.goto((ROOT / page_path).as_uri())
                m = page.evaluate("() => ({sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth})")
                ok = m["sw"] <= m["cw"]
                failures += 0 if ok else 1
                print(f"{'PASS' if ok else 'FAIL'}  {theme:5} {page_path:20} {w:>4}px  scrollWidth={m['sw']} clientWidth={m['cw']}")
                if page_path == "index.html":
                    page.screenshot(path=str(SHOTS / f"index-{theme}-{w}.png"))
                ctx.close()
    browser.close()
print("\nAll pages free of horizontal scroll." if not failures else f"\n{failures} failure(s).")
sys.exit(1 if failures else 0)
