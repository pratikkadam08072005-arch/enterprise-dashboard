/**
 * app.js: entry point, loaded as <script type="module"> on every page.
 *
 *   layout.js    page chrome (theme, menu, dialogs, forms, sortable tables)
 *   products.js  Products page controller (only runs where #product-grid exists)
 *     api.js       REST client           storage.js  localStorage + cache
 *     state.js     store + cart logic    filters.js  search / category / sort
 *     render.js    DOM builders
 */
import { initTheme, initMenu, initDialogs, initForms, initSortableTables } from './layout.js';
import { initProducts } from './products.js';

initTheme();
initMenu();
initDialogs();
initForms();
initSortableTables();
initProducts();
