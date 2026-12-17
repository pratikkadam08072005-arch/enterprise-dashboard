# Enterprise Dashboard – Semantic HTML5 & Accessible Component Architecture

Structural foundation for an enterprise dashboard built with strict HTML5 semantics and WCAG 2.1 AA practices. No frameworks, no build step.

## Structure

```
index.html              Dashboard overview (cards, table, aside, progress)
pages/users.html        Data table (sortable), modal dialogs
pages/settings.html     Full accessible form (fieldsets, validation)
components/             Reusable HTML fragments (header, sidebar, footer, data-table, modal-dialog, form-controls)
css/styles.css          Styles (contrast-checked, focus-visible, reduced motion, responsive)
js/app.js               Progressive enhancement: menu toggle, dialogs, validation, table sorting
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
java -jar node_modules/vnu-jar/build/dist/vnu.jar --also-check-css index.html pages/*.html css/styles.css
```

Or paste each page into https://validator.w3.org/#validate_by_input. Result: 0 errors, 0 warnings.

## Run locally

Open `index.html` in a browser, or `python3 -m http.server 8000`.
