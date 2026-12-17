# Enterprise Dashboard – Semantic HTML5 & Accessible Component Architecture

Structural foundation for an enterprise dashboard built with strict HTML5 semantics and WCAG 2.1 AA practices. No frameworks, no build step.

## Structure

```
index.html               Dashboard overview
pages/products.html      Live product catalogue (REST API client demo)
pages/users.html         Sortable data table, modal dialogs
pages/settings.html      Accessible form with validation
components/              Reusable HTML fragments (header, sidebar, footer, table, modals, forms, catalogue, cart)
css/style.css            Design tokens + mobile-first responsive styles (Grid, Flexbox, glass, light/dark)
js/app.js                Entry module (type="module"): wires everything together
js/api.js                REST client: fetch, timeout, retry/backoff, typed errors, payload validation
js/storage.js            Safe localStorage wrapper, API response cache, cart/preference persistence
js/state.js              Observable store + immutable cart helpers
js/filters.js            Pure search / category / sort / format helpers
js/render.js             DOM builders (skeletons, tabs, cards, banners, cart), no innerHTML
js/products.js           Products page controller
js/layout.js             Theme toggle, menu, dialogs, form validation, sortable tables
js/theme.js              Applies the saved theme before first paint
tests/                   Unit tests (node:test) and browser tests (Playwright, mocked API)
docs/                    validation.md and screenshots/
```

## Semantic landmarks

`header` (banner) · `nav` (Primary, Footer, Pagination, each with a unique `aria-label`) · `aside` (sidebar + notices) · `main#main` · `section` (each with a heading via `aria-labelledby`) · `article` (cards, updates) · `footer` (contentinfo).

## Accessibility features

- Skip link, single `h1` per page, logical heading order, `lang="en"`
- `aria-current="page"` on the active nav link
- Data tables: `<caption>`, `scope`, `aria-sort`, live-region announcement on sort, labelled row actions
- Modals: native `<dialog>` with `showModal()` (focus trap, Esc to close, focus return), `aria-labelledby`/`aria-describedby`, `alertdialog` for destructive confirmation
- Forms: explicit `<label for>`, `<fieldset>`/`<legend>`, `required`, `minlength`, `pattern`, `type`, `autocomplete`, `aria-describedby` hints and errors, `aria-invalid`, focusable error summary with links to fields
- Visible focus ring, 44px minimum targets, `prefers-reduced-motion` support, responsive layout

## Validate

```
npm install vnu-jar
java -jar node_modules/vnu-jar/build/dist/vnu.jar --also-check-css index.html pages/*.html css/style.css
```

Or paste each page into https://validator.w3.org/#validate_by_input. Result: 0 errors, 0 warnings.

## Run locally

The JavaScript uses ES modules, which browsers block on `file://`, so serve the folder:

```
python3 -m http.server 8000      # or: npm start
# then open http://localhost:8000
```

Works on GitHub Pages as-is.

## CSS architecture (style.css)

1. **Design tokens in `:root`**: brand palette, fluid type scale (`clamp()`), spacing scale (`--space-1` to `--space-8`), radii, shadows, glass blur, motion and layout tokens.
2. **Themes**: light by default; dark via `:root[data-theme="dark"]` or the system preference when no choice is saved. Only token values change, never component rules.
3. **Mobile-first**: base styles target 320px; `min-width` media queries add layout at **768px** (sidebar + 2-column cards), **1024px** (12-column dashboard grid, 2-column forms) and **1440px** (4-column cards, wider sidebar, 3-column forms).
4. **Modern styling**: glassmorphism (`backdrop-filter` with a solid fallback via `@supports`), soft layered shadows, hover/focus transitions disabled under `prefers-reduced-motion`.
5. **No horizontal scroll**: `minmax(0, 1fr)` grid tracks, `min-width: 0` on grid items and fieldsets, and tables scroll inside their own focusable `.table-wrap`.

## Responsive proof

![Responsive demo at 320, 768, 1024 and 1440px in light and dark themes](docs/screenshots/responsive-demo.png)

Run the check yourself: `pip install playwright && playwright install chromium && python3 tests/e2e.py`

## REST API client (Products page)

Data comes from the public [Fake Store API](https://fakestoreapi.com) (`/products`, `/products/categories`).

| Requirement | Where |
|---|---|
| `async/await` fetch | `js/api.js`: `request()`, `getProducts()`, `getCategories()` |
| Real-time search, category tabs, sorting (no reload) | `js/filters.js` (pure logic) + `js/products.js` (events) + `js/render.js` (DOM) |
| Client-side state + `localStorage` | `js/state.js` store; `js/storage.js` persists the **cart**, **sort/category preferences** and a 10-minute **API cache** |
| Error handling + loading states | Typed `ApiError` (timeout, network, HTTP, parse) mapped to friendly banners with **Try again**; skeleton cards while loading; saved data is shown if the network fails |

Design decisions worth knowing:
- Requests time out after 8 s and retry transient failures (network, timeout, 5xx, 429) twice with exponential backoff; 4xx errors are not retried.
- A newer request cancels the previous one (`AbortController`), so slow responses cannot overwrite fresh ones.
- API text is inserted with `textContent`, never `innerHTML`, and cached/stored data is re-validated on read.
- Tabs follow the ARIA tabs pattern (arrow keys, Home/End); loading, results and cart changes are announced through `role="status"` regions; errors use `role="alert"`.

## Tests

```
npm test                                   # 20 unit tests (filters, cart/store, API client), no dependencies
pip install playwright pillow && playwright install chromium
npm install axe-core                       # optional accessibility scan
python3 tests/e2e.py                       # 11 browser checks against a mocked API
python3 tests/screenshots.py               # regenerates docs/screenshots/
```

The browser tests intercept `fakestoreapi.com`, so they are deterministic and work offline. They cover skeleton loading, search, tabs and keyboard navigation, sorting, cart totals and persistence across reload, network and HTTP errors with retry, cache and offline fallback, HTML-injection safety, horizontal overflow (4 pages x 5 widths x 2 themes), and an axe-core WCAG 2.1 A/AA scan.

![API client states: loading skeletons, live search and sort, error banner, mobile cart](docs/screenshots/api-demo.png)
