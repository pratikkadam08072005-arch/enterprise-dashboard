# Validation log

| Check | Tool | Result |
|---|---|---|
| index.html | W3C Nu HTML Checker (vnu.jar) | 0 errors, 0 warnings |
| pages/users.html | W3C Nu HTML Checker | 0 errors, 0 warnings |
| pages/settings.html | W3C Nu HTML Checker | 0 errors, 0 warnings |
| pages/products.html | W3C Nu HTML Checker | 0 errors, 0 warnings |
| css/style.css | W3C Nu (CSS check) | 0 errors |
| Horizontal overflow (4 pages x 5 widths x 2 themes) | tests/e2e.py | pass |
| Unit tests (filters, cart/store, API client) | npm test | 20/20 pass |
| Browser tests (mocked API) | tests/e2e.py | 11/11 pass |
| axe-core WCAG 2.1 A/AA, Products page, light + dark | tests/e2e.py | 0 violations |

## Manual checks to repeat before submission
- [ ] Re-run https://validator.w3.org/ on the deployed/raw pages and attach screenshots
- [ ] Keyboard-only pass: Tab order, dialog open/close, Esc, focus return
- [ ] Lighthouse accessibility score (target 100) for each page
- [ ] Screen reader spot check (NVDA or VoiceOver): landmarks list, table navigation, form errors
- [ ] 200% zoom and 320px width reflow
