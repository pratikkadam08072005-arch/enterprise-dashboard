# Enterprise Dashboard – Semantic HTML5 & Accessible Component Architecture

Structural foundation for an enterprise dashboard built with strict HTML5 semantics and WCAG 2.1 AA practices. No frameworks, no build step.

## Structure

```
index.html              Dashboard overview (cards, table, aside, progress)
pages/users.html        Data table (sortable), modal dialogs
pages/settings.html     Full accessible form (fieldsets, validation)
components/             Reusable HTML fragments (header, sidebar, footer, data-table, modal-dialog, form-controls)
css/style.css           Design tokens + mobile-first responsive styles (Grid, Flexbox, glass, light/dark)
js/theme.js             Applies the saved theme before first paint
js/app.js               Progressive enhancement: theme toggle, menu, dialogs, validation, table sorting
tests/overflow-check.py Playwright test: no horizontal scroll at 320/360/768/1024/1440px, both themes
docs/screenshots/       responsive-demo.png (all breakpoints, light and dark) plus individual captures
docs/validation.md      Validation and accessibility checklist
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

Open `index.html` in a browser, or `python3 -m http.server 8000`.

## CSS architecture (style.css)

1. **Design tokens in `:root`**: brand palette, fluid type scale (`clamp()`), spacing scale (`--space-1` to `--space-8`), radii, shadows, glass blur, motion and layout tokens.
2. **Themes**: light by default; dark via `:root[data-theme="dark"]` or the system preference when no choice is saved. Only token values change, never component rules.
3. **Mobile-first**: base styles target 320px; `min-width` media queries add layout at **768px** (sidebar + 2-column cards), **1024px** (12-column dashboard grid, 2-column forms) and **1440px** (4-column cards, wider sidebar, 3-column forms).
4. **Modern styling**: glassmorphism (`backdrop-filter` with a solid fallback via `@supports`), soft layered shadows, hover/focus transitions disabled under `prefers-reduced-motion`.
5. **No horizontal scroll**: `minmax(0, 1fr)` grid tracks, `min-width: 0` on grid items and fieldsets, and tables scroll inside their own focusable `.table-wrap`.

## Responsive proof

![Responsive demo at 320, 768, 1024 and 1440px in light and dark themes](docs/screenshots/responsive-demo.png)

Run the check yourself: `pip install playwright && playwright install chromium && python3 tests/overflow-check.py`
