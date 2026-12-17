"""End-to-end checks for the Products page and layout (Playwright + mocked API).

  pip install playwright && playwright install chromium
  python3 tests/e2e.py
Optional: npm install axe-core  (adds an automated accessibility scan)
"""
import json, pathlib, sys
from playwright.sync_api import sync_playwright, expect
from helpers import ROOT, Mock, install, serve

server, BASE = serve()
URL = f"{BASE}/pages/products.html"
results = []


def check(name, fn):
    try:
        fn()
        results.append((True, name))
        print(f"PASS  {name}")
    except Exception as e:  # noqa: BLE001
        results.append((False, name))
        print(f"FAIL  {name}\n      {str(e).splitlines()[0][:200]}")


def cards(page):
    return page.locator(".product-card-item:not([aria-hidden])")


def open_products(browser, mock, **ctx_args):
    ctx = browser.new_context(viewport={"width": 1280, "height": 900}, **ctx_args)
    install(ctx, mock)
    page = ctx.new_page()
    page.goto(URL)
    return ctx, page


with sync_playwright() as p:
    browser = p.chromium.launch()

    def t_loading():
        mock = Mock(hold=True)
        ctx, page = open_products(browser, mock)
        expect(page.locator(".skeleton-card")).to_have_count(8)
        assert page.locator("#product-grid").get_attribute("aria-busy") == "true"
        expect(page.locator("#result-count")).to_have_text("Loading products\u2026")
        mock.release()
        expect(cards(page)).to_have_count(12)
        assert page.locator("#product-grid").get_attribute("aria-busy") == "false"
        expect(page.locator("#result-count")).to_have_text("Showing 12 of 12 products.")
        expect(page.locator("[role=tab]")).to_have_count(5)
        expect(page.locator("[role=tab]").first).to_have_text("All (12)")
        ctx.close()
    check("skeletons show while loading, then 12 products render with 5 tabs", t_loading)

    def t_search():
        ctx, page = open_products(browser, Mock())
        expect(cards(page)).to_have_count(12)
        page.fill("#product-search", "jacket")
        expect(cards(page)).to_have_count(3)
        expect(page.locator("#result-count")).to_contain_text("matching")
        page.fill("#product-search", "zzzzzz")
        expect(page.locator(".empty-state")).to_contain_text("No products match")
        page.click("[data-clear-filters]")
        expect(cards(page)).to_have_count(12)
        ctx.close()
    check("live search filters, shows empty state, and can be cleared", t_search)

    def t_tabs():
        ctx, page = open_products(browser, Mock())
        expect(cards(page)).to_have_count(12)
        page.get_by_role("tab", name="Electronics (3)").click()
        expect(cards(page)).to_have_count(3)
        assert page.get_by_role("tab", name="Electronics (3)").get_attribute("aria-selected") == "true"
        page.keyboard.press("ArrowRight")
        expect(page.get_by_role("tab", name="Jewelery (3)")).to_have_attribute("aria-selected", "true")
        page.keyboard.press("End")
        expect(cards(page)).to_have_count(2)
        expect(page.locator("#result-count")).to_contain_text("Women's clothing")
        ctx.close()
    check("category tabs filter and support arrow/Home/End keys", t_tabs)

    def t_sort():
        ctx, page = open_products(browser, Mock())
        expect(cards(page)).to_have_count(12)
        page.select_option("#product-sort", "price-asc")
        expect(page.locator(".product-price").first).to_have_text("$9.99")
        page.select_option("#product-sort", "price-desc")
        expect(page.locator(".product-price").first).to_have_text("$999.99")
        ctx.close()
    check("sorting reorders the grid without reload", t_sort)

    def t_cart_and_prefs():
        ctx, page = open_products(browser, Mock())
        expect(cards(page)).to_have_count(12)
        page.click('[data-add="3"]'); page.click('[data-add="3"]'); page.click('[data-add="7"]')
        expect(page.locator("#cart-count")).to_have_text("3")
        page.click('[data-open-dialog="cart-dialog"]')
        expect(page.locator(".cart-item")).to_have_count(2)
        expect(page.locator("#cart-total")).to_have_text("$121.97")
        page.click('[data-cart-action="inc"][data-id="7"]')
        expect(page.locator("#cart-total")).to_have_text("$131.96")
        page.click('[data-close-dialog] >> nth=-1')
        page.select_option("#product-sort", "price-desc")
        page.get_by_role("tab", name="Jewelery (3)").click()
        page.reload()
        expect(cards(page)).to_have_count(3)
        expect(page.locator("#cart-count")).to_have_text("4")
        assert page.locator("#product-sort").input_value() == "price-desc"
        assert json.loads(page.evaluate("localStorage.getItem('nw:cart')"))["3"]["qty"] == 2
        page.click('[data-open-dialog="cart-dialog"]')
        page.click("#cart-clear")
        expect(page.locator("#cart-count")).to_have_text("0")
        expect(page.locator("#cart-empty")).to_be_visible()
        ctx.close()
    check("cart totals, quantity controls, cart + sort/category persist across reload", t_cart_and_prefs)

    def t_error_retry():
        mock = Mock(mode="fail")
        ctx, page = open_products(browser, mock)
        banner = page.locator(".banner-error")
        expect(banner).to_be_visible(timeout=15000)
        assert banner.get_attribute("role") == "alert"
        expect(banner).to_contain_text("could not reach the server")
        expect(page.locator(".empty-state")).to_contain_text("could not be loaded")
        mock.mode = "ok"
        page.get_by_role("button", name="Try again").click()
        expect(cards(page)).to_have_count(12)
        expect(page.locator(".banner")).to_have_count(0)
        ctx.close()
    check("network failure shows an alert banner; Try again recovers", t_error_retry)

    def t_server_error():
        ctx, page = open_products(browser, Mock(mode="500"))
        expect(page.locator(".banner-error")).to_contain_text("having problems (error 500)", timeout=15000)
        ctx.close()
    check("HTTP 500 maps to a friendly message", t_server_error)

    def t_cache():
        mock = Mock()
        ctx, page = open_products(browser, mock)
        expect(cards(page)).to_have_count(12)
        mock.mode = "fail"
        page.reload()  # fresh cache: no network needed, no banner
        expect(cards(page)).to_have_count(12)
        expect(page.locator(".banner")).to_have_count(0)
        page.evaluate("""() => ['products','categories'].forEach(k => {
            const key = 'nw:cache:' + k; const e = JSON.parse(localStorage.getItem(key));
            e.savedAt = Date.now() - 60 * 60 * 1000; localStorage.setItem(key, JSON.stringify(e)); })""")
        page.reload()  # stale cache + dead network: show saved data with a warning
        expect(page.locator(".banner-warning")).to_contain_text("Showing saved products", timeout=15000)
        expect(cards(page)).to_have_count(12)
        ctx.close()
    check("fresh cache skips the network; stale cache is used as offline fallback", t_cache)

    def t_xss():
        ctx = browser.new_context()
        install(ctx, Mock())
        import helpers
        evil = [dict(helpers.PRODUCTS[0], title='<img src=x onerror="window.__pwned=1">Bad')]
        ctx.route("https://fakestoreapi.com/products", lambda r: r.fulfill(body=json.dumps(evil), content_type="application/json", headers=helpers.CORS))
        page = ctx.new_page(); page.goto(URL)
        expect(cards(page)).to_have_count(1)
        assert page.evaluate("window.__pwned") is None
        expect(page.locator(".product-title")).to_contain_text("<img src=x")
        ctx.close()
    check("API text is rendered as text, never as HTML", t_xss)

    def t_overflow():
        bad = []
        pages = ["index.html", "pages/products.html", "pages/users.html", "pages/settings.html"]
        for scheme in ("light", "dark"):
            for path in pages:
                for w, h in [(320, 640), (360, 740), (768, 1024), (1024, 768), (1440, 900)]:
                    ctx = browser.new_context(viewport={"width": w, "height": h}, color_scheme=scheme)
                    install(ctx, Mock())
                    page = ctx.new_page(); page.goto(f"{BASE}/{path}")
                    if "products" in path:
                        expect(cards(page)).to_have_count(12)
                        if w == 320:
                            page.click('[data-add="1"]'); page.click('[data-open-dialog="cart-dialog"]')
                    m = page.evaluate("() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]")
                    if m[0] > m[1]:
                        bad.append(f"{scheme} {path} {w}px scrollWidth={m[0]}")
                    ctx.close()
        assert not bad, "; ".join(bad)
    check("no horizontal scroll: 4 pages x 5 widths x 2 themes (incl. open cart at 320px)", t_overflow)

    axe = ROOT / "node_modules" / "axe-core" / "axe.min.js"
    if axe.exists():
        def t_axe():
            problems = []
            for scheme in ("light", "dark"):
                ctx = browser.new_context(viewport={"width": 1280, "height": 900}, color_scheme=scheme)
                install(ctx, Mock())
                page = ctx.new_page(); page.goto(URL)
                expect(cards(page)).to_have_count(12)
                page.add_script_tag(path=str(axe))
                res = page.evaluate("axe.run(document, {runOnly: ['wcag2a','wcag2aa','wcag21a','wcag21aa']})")
                problems += [f"{scheme}: {v['id']} ({len(v['nodes'])})" for v in res["violations"]]
                ctx.close()
            assert not problems, ", ".join(problems)
        check("axe-core: 0 WCAG 2.1 A/AA violations on the loaded Products page", t_axe)
    else:
        print("SKIP  axe-core scan (run `npm install axe-core` to enable)")
    browser.close()

server.shutdown()
failed = [n for ok, n in results if not ok]
print(f"\n{len(results) - len(failed)}/{len(results)} checks passed")
sys.exit(1 if failed else 0)
