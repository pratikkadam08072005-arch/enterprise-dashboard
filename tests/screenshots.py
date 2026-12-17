"""Captures the API-client demo screenshots into docs/screenshots/ (uses the mocked API)."""
from playwright.sync_api import sync_playwright, expect
from PIL import Image, ImageDraw, ImageFont
from helpers import ROOT, Mock, install, serve

OUT = ROOT / "docs" / "screenshots"
OUT.mkdir(parents=True, exist_ok=True)
server, BASE = serve()
URL = f"{BASE}/pages/products.html"
cards = lambda page: page.locator(".product-card-item:not([aria-hidden])")

with sync_playwright() as p:
    b = p.chromium.launch()

    def new(mock, w=1024, h=1000, scheme="light"):
        ctx = b.new_context(viewport={"width": w, "height": h}, color_scheme=scheme)
        install(ctx, mock)
        page = ctx.new_page(); page.goto(URL)
        return ctx, page

    mock = Mock(hold=True)
    ctx, page = new(mock)
    expect(page.locator(".skeleton-card")).to_have_count(8)
    page.screenshot(path=str(OUT / "api-1-loading-skeleton.png"))
    mock.release(); ctx.close()

    ctx, page = new(Mock())
    expect(cards(page)).to_have_count(12)
    page.fill("#product-search", "jacket"); page.select_option("#product-sort", "price-asc")
    expect(cards(page)).to_have_count(3)
    page.wait_for_timeout(400)
    page.screenshot(path=str(OUT / "api-2-search-sort.png"))
    ctx.close()

    ctx, page = new(Mock(mode="fail"))
    expect(page.locator(".banner-error")).to_be_visible(timeout=15000)
    page.screenshot(path=str(OUT / "api-3-error-banner.png"))
    ctx.close()

    ctx, page = new(Mock(), 360, 740, "dark")
    expect(cards(page)).to_have_count(12)
    page.click('[data-add="3"]'); page.click('[data-add="3"]'); page.click('[data-add="7"]')
    page.click('[data-open-dialog="cart-dialog"]'); page.wait_for_timeout(300)
    page.screenshot(path=str(OUT / "api-4-mobile-cart-dark.png"))
    ctx.close(); b.close()
server.shutdown()

# composite
def font(sz):
    for f in ("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf"):
        try: return ImageFont.truetype(f, sz)
        except Exception: pass
    return ImageFont.load_default()
shots = [("1  Loading skeletons", "api-1-loading-skeleton.png"), ("2  Live search + sort", "api-2-search-sort.png"),
         ("3  Error banner + retry", "api-3-error-banner.png"), ("4  Mobile cart (dark)", "api-4-mobile-cart-dark.png")]
H, pad, label = 640, 28, 44
ims = []
for title, f in shots:
    im = Image.open(OUT / f).convert("RGB"); r = H / im.height
    ims.append((title, im.resize((int(im.width * r), H), Image.LANCZOS)))
rows = [ims[:3], ims[3:]]
W = max(sum(i.width for _, i in row) + pad * (len(row) + 1) for row in rows)
canvas = Image.new("RGB", (W, 2 * (H + label) + 3 * pad), (24, 28, 40))
d = ImageDraw.Draw(canvas); y = pad
for row in rows:
    x = pad
    for title, im in row:
        d.text((x, y), title, fill=(255, 255, 255), font=font(22))
        canvas.paste(im, (x, y + label)); x += im.width + pad
    y += H + label + pad
canvas.save(OUT / "api-demo.png", optimize=True)
print(canvas.size)
