/**
 * products.js: controller for the Products page.
 *
 * Flow: init -> skeleton -> load (cache or API) -> state -> render.
 * State lives in one store; every user action is a setState() and the
 * subscriber below decides which parts of the DOM need to change.
 */
import { ApiError, getProducts, getCategories, normalizeProduct } from './api.js';
import { cacheGet, cacheSet, readCart, writeCart, readPrefs, writePrefs } from './storage.js';
import { createStore, addItem, setQuantity, removeItem, clearCart } from './state.js';
import { filterProducts, sortProducts, categoryCounts, formatCategory, debounce } from './filters.js';
import * as view from './render.js';

const messageOf = (err) => (err instanceof ApiError ? err.userMessage : 'Something went wrong while loading products.');

/** Re-validate anything read back from localStorage; it may have been edited or be from an old version. */
function fromCache(entry) {
  if (!entry || !Array.isArray(entry.data)) { return null; }
  return entry;
}

export function initProducts() {
  const $ = (id) => document.getElementById(id);
  const els = {
    grid: $('product-grid'), panel: $('product-panel'), tabs: $('category-tabs'), search: $('product-search'),
    sort: $('product-sort'), count: $('result-count'), banner: $('banner-region'), status: $('cart-status'),
    cartDialog: $('cart-dialog'), cartList: $('cart-items'), cartEmpty: $('cart-empty'), cartTotal: $('cart-total'),
    cartCount: $('cart-count'), cartClear: $('cart-clear'),
  };
  if (!els.grid) { return; }

  const prefs = readPrefs();
  const store = createStore({
    status: 'loading', products: [], categories: [], query: '', category: prefs.category, sort: prefs.sort, cart: readCart(),
  });
  els.sort.value = prefs.sort;
  let controller = null;

  const announce = (message) => {
    els.status.textContent = '';
    setTimeout(() => { els.status.textContent = message; }, 50);
  };

  /* ---------- Rendering ---------- */

  const visibleProducts = (s) => sortProducts(filterProducts(s.products, { query: s.query, category: s.category }), s.sort);

  function describe(s, shown) {
    let text = `Showing ${shown} of ${s.products.length} products`;
    if (s.category !== 'all') { text += ` in ${formatCategory(s.category)}`; }
    if (s.query.trim()) { text += ` matching \u201c${s.query.trim()}\u201d`; }
    return `${text}.`;
  }

  function renderGrid(s) {
    els.grid.setAttribute('aria-busy', String(s.status === 'loading'));
    if (s.status === 'loading') {
      view.renderSkeleton(els.grid);
      els.count.textContent = 'Loading products\u2026';
      return;
    }
    if (s.status === 'error') {
      view.renderLoadError(els.grid);
      els.count.textContent = 'Products are unavailable.';
      return;
    }
    const list = visibleProducts(s);
    if (list.length === 0) { view.renderEmpty(els.grid); } else { view.renderProducts(els.grid, list, s.cart); }
    els.count.textContent = describe(s, list.length);
  }

  function renderTabs(s) {
    view.renderTabs(els.tabs, categoryCounts(s.products, s.categories), s.products.length, s.category);
    els.panel.setAttribute('aria-labelledby', `tab-${view.slug(s.category)}`);
  }

  function renderCart(s) {
    view.renderCart({ list: els.cartList, empty: els.cartEmpty, total: els.cartTotal, count: els.cartCount, clear: els.cartClear }, s.cart);
  }

  store.subscribe((s, prev) => {
    const dataChanged = s.products !== prev.products || s.categories !== prev.categories;
    if (dataChanged || s.status !== prev.status || s.query !== prev.query || s.category !== prev.category || s.sort !== prev.sort) {
      renderGrid(s);
    }
    if (dataChanged) { renderTabs(s); }
    else if (s.category !== prev.category) {
      view.updateTabs(els.tabs, s.category);
      els.panel.setAttribute('aria-labelledby', `tab-${view.slug(s.category)}`);
    }
    if (s.category !== prev.category || s.sort !== prev.sort) { writePrefs({ category: s.category, sort: s.sort }); }
    if (s.cart !== prev.cart) { writeCart(s.cart); renderCart(s); view.updateInCart(els.grid, s.cart); }
  });

  /* ---------- Data loading ---------- */

  function applyData(products, categories) {
    const known = categories.length ? categories : [...new Set(products.map((p) => p.category))];
    store.setState((s) => ({
      status: 'ready', products, categories: known,
      category: s.category === 'all' || known.includes(s.category) || products.some((p) => p.category === s.category) ? s.category : 'all',
    }));
  }

  async function load({ force = false } = {}) {
    if (controller) { controller.abort(); }
    controller = new AbortController();
    const { signal } = controller;
    view.clearBanner(els.banner);
    store.setState({ status: 'loading' });

    const cachedProducts = fromCache(cacheGet('products'));
    const cachedCategories = fromCache(cacheGet('categories'));
    const cachedList = cachedProducts ? cachedProducts.data.map(normalizeProduct).filter(Boolean) : [];

    if (!force && cachedProducts && cachedProducts.fresh && cachedCategories && cachedList.length) {
      applyData(cachedList, cachedCategories.data.filter((c) => typeof c === 'string'));
      return;
    }

    try {
      const [products, categories] = await Promise.all([getProducts({ signal }), getCategories({ signal })]);
      if (signal.aborted) { return; } // a newer load() superseded this one
      cacheSet('products', products);
      cacheSet('categories', categories);
      applyData(products, categories);
    } catch (err) {
      if (signal.aborted || (err && err.kind === 'abort')) { return; }
      controller.abort(); // stop the sibling request
      const retry = [{ label: 'Try again', onClick: () => load({ force: true }) }];
      if (cachedList.length) {
        const minutes = Math.max(1, Math.round((Date.now() - cachedProducts.savedAt) / 60000));
        applyData(cachedList, cachedCategories ? cachedCategories.data.filter((c) => typeof c === 'string') : []);
        view.showBanner(els.banner, {
          type: 'warning', title: 'Showing saved products.',
          message: `${messageOf(err)} These were saved ${minutes} minute${minutes === 1 ? '' : 's'} ago and may be out of date.`, actions: retry,
        });
      } else {
        store.setState({ status: 'error', products: [], categories: [] });
        view.showBanner(els.banner, { type: 'error', title: 'Could not load products.', message: messageOf(err), actions: retry });
      }
    }
  }

  /* ---------- User actions ---------- */

  const setCategory = (category) => store.setState({ category });

  els.search.addEventListener('input', debounce(() => store.setState({ query: els.search.value }), 200));
  els.sort.addEventListener('change', () => store.setState({ sort: els.sort.value }));

  els.tabs.addEventListener('click', (e) => {
    const tab = e.target.closest('[role="tab"]');
    if (tab) { setCategory(tab.dataset.category); }
  });
  els.tabs.addEventListener('keydown', (e) => {
    const tabs = [...els.tabs.querySelectorAll('[role="tab"]')];
    const i = tabs.indexOf(document.activeElement);
    const targets = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 };
    if (i < 0 || !(e.key in targets)) { return; }
    e.preventDefault();
    const next = tabs[(targets[e.key] + tabs.length) % tabs.length];
    setCategory(next.dataset.category);
    next.focus();
  });

  els.grid.addEventListener('click', (e) => {
    const add = e.target.closest('[data-add]');
    if (add) {
      const product = store.getState().products.find((p) => String(p.id) === add.dataset.add);
      if (product) {
        store.setState((s) => ({ cart: addItem(s.cart, product) }));
        announce(`Added ${product.title} to cart.`);
      }
      return;
    }
    if (e.target.closest('[data-clear-filters]')) {
      els.search.value = '';
      store.setState({ query: '', category: 'all' });
      els.search.focus();
    }
  });

  els.cartDialog.addEventListener('click', (e) => {
    const button = e.target.closest('[data-cart-action]');
    if (!button) { return; }
    const { id } = button.dataset;
    const action = button.dataset.cartAction;
    const item = store.getState().cart[id];
    if (!item) { return; }
    if (action === 'inc') { store.setState((s) => ({ cart: setQuantity(s.cart, id, item.qty + 1) })); }
    if (action === 'dec') { store.setState((s) => ({ cart: setQuantity(s.cart, id, item.qty - 1) })); }
    if (action === 'remove') { store.setState((s) => ({ cart: removeItem(s.cart, id) })); announce(`Removed ${item.title} from cart.`); }
    // The list was rebuilt, so put keyboard focus back somewhere sensible.
    const again = els.cartList.querySelector(`[data-cart-action="${action}"][data-id="${id}"]`)
      || els.cartList.querySelector('button') || els.cartDialog.querySelector('[data-close-dialog]');
    if (again) { again.focus(); }
  });

  els.cartClear.addEventListener('click', () => {
    store.setState({ cart: clearCart() });
    announce('Cart cleared.');
    els.cartDialog.querySelector('[data-close-dialog]').focus();
  });

  /* ---------- Go ---------- */
  renderGrid(store.getState());
  renderCart(store.getState());
  load();
}
