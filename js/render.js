/**
 * render.js: DOM builders. All dynamic text goes through textContent / text nodes
 * (never innerHTML), so API data can never inject markup.
 */
import { formatPrice, formatCategory } from './filters.js';
import { cartCount, cartTotal } from './state.js';

const PLACEHOLDER_IMG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240"><rect width="240" height="240" fill="#e8edf5"/><text x="120" y="128" font-family="Arial" font-size="16" text-anchor="middle" fill="#47536a">No image</text></svg>');

/** Tiny hyperscript helper. Strings in `children` become text nodes. */
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  Object.entries(attrs).forEach(([key, value]) => {
    if (value == null) { return; }
    if (key === 'class') { node.className = value; }
    else if (key === 'hidden' || key === 'disabled') { node[key] = Boolean(value); }
    else { node.setAttribute(key, String(value)); }
  });
  node.append(...children.flat().filter((c) => c != null));
  return node;
}

export const slug = (value) => String(value).replace(/[^a-z0-9]+/gi, '-').toLowerCase();

/* ---------- Loading skeletons ---------- */

export function renderSkeleton(grid, count = 8) {
  const cards = Array.from({ length: count }, () =>
    el('li', { class: 'product-card-item', 'aria-hidden': 'true' },
      el('div', { class: 'product-card skeleton-card' },
        el('div', { class: 'skeleton skeleton-media' }),
        el('div', { class: 'skeleton skeleton-line' }),
        el('div', { class: 'skeleton skeleton-line short' }),
        el('div', { class: 'skeleton skeleton-btn' }))));
  grid.replaceChildren(...cards);
}

/* ---------- Category tabs ---------- */

/** @param {{category: string, count: number}[]} categories */
export function renderTabs(tablist, categories, total, active) {
  const items = [{ value: 'all', label: `All (${total})` }]
    .concat(categories.map((c) => ({ value: c.category, label: `${formatCategory(c.category)} (${c.count})` })));
  tablist.replaceChildren(...items.map((item) =>
    el('button', {
      type: 'button', role: 'tab', id: `tab-${slug(item.value)}`, 'data-category': item.value,
      'aria-selected': item.value === active, 'aria-controls': 'product-panel', tabindex: item.value === active ? 0 : -1,
    }, item.label)));
}

/** Update selection in place so keyboard focus is not lost. */
export function updateTabs(tablist, active) {
  tablist.querySelectorAll('[role="tab"]').forEach((tab) => {
    const selected = tab.dataset.category === active;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
  });
}

/* ---------- Product cards ---------- */

function productCard(p, qty) {
  const img = el('img', { src: p.image || PLACEHOLDER_IMG, alt: p.title, width: 240, height: 240, loading: 'lazy', decoding: 'async' });
  img.addEventListener('error', () => { if (img.src !== PLACEHOLDER_IMG) { img.src = PLACEHOLDER_IMG; } }, { once: true });

  return el('li', { class: 'product-card-item', 'data-id': p.id },
    el('article', { class: 'product-card' },
      el('div', { class: 'product-media' }, img),
      el('p', { class: 'product-category' }, formatCategory(p.category)),
      el('h3', { class: 'product-title' }, p.title),
      el('p', { class: 'product-rating' },
        el('span', { 'aria-hidden': 'true' }, `★ ${p.rating.rate.toFixed(1)} (${p.rating.count})`),
        el('span', { class: 'visually-hidden' }, `Rated ${p.rating.rate.toFixed(1)} out of 5 from ${p.rating.count} reviews`)),
      el('p', { class: 'product-price' }, formatPrice(p.price)),
      el('p', { class: 'in-cart hint', hidden: qty === 0 }, `In your cart: ${qty}`),
      el('button', { type: 'button', class: 'btn btn-small', 'data-add': p.id, 'aria-label': `Add to cart: ${p.title}` }, 'Add to cart')));
}

export function renderProducts(grid, products, cart) {
  grid.replaceChildren(...products.map((p) => productCard(p, cart[String(p.id)] ? cart[String(p.id)].qty : 0)));
}

/** Refresh only the "In your cart" labels (keeps focus and avoids image reloads). */
export function updateInCart(grid, cart) {
  grid.querySelectorAll('.product-card-item[data-id]').forEach((item) => {
    const entry = cart[item.dataset.id];
    const label = item.querySelector('.in-cart');
    if (!label) { return; }
    label.hidden = !entry;
    label.textContent = entry ? `In your cart: ${entry.qty}` : '';
  });
}

export function renderEmpty(grid) {
  grid.replaceChildren(el('li', { class: 'empty-state' },
    el('p', {}, 'No products match your search.'),
    el('button', { type: 'button', class: 'btn btn-secondary btn-small', 'data-clear-filters': '' }, 'Clear search and category')));
}

export function renderLoadError(grid) {
  grid.replaceChildren(el('li', { class: 'empty-state' }, el('p', {}, 'Products could not be loaded.')));
}

/* ---------- Banners ---------- */

export function clearBanner(region) { region.replaceChildren(); }

/**
 * @param {{type?: 'error'|'warning'|'info', title?: string, message: string, actions?: {label: string, onClick: () => void}[]}} options
 */
export function showBanner(region, { type = 'error', title, message, actions = [] }) {
  const buttons = actions.map((a) => {
    const b = el('button', { type: 'button', class: 'btn btn-small' }, a.label);
    b.addEventListener('click', a.onClick);
    return b;
  });
  const dismiss = el('button', { type: 'button', class: 'btn btn-secondary btn-small' }, 'Dismiss');
  dismiss.addEventListener('click', () => clearBanner(region));
  region.replaceChildren(el('div', { class: `banner banner-${type}`, role: type === 'error' ? 'alert' : 'status' },
    el('p', { class: 'banner-text' }, title ? el('strong', {}, `${title} `) : null, message),
    el('div', { class: 'banner-actions' }, ...buttons, dismiss)));
}

/* ---------- Cart dialog ---------- */

export function renderCart(ui, cart) {
  const entries = Object.entries(cart);
  ui.list.replaceChildren(...entries.map(([id, item]) =>
    el('li', { class: 'cart-item' },
      el('div', { class: 'cart-item-info' },
        el('p', { class: 'cart-item-title' }, item.title),
        el('p', { class: 'hint' }, `${formatPrice(item.price)} each`)),
      el('div', { class: 'qty', role: 'group', 'aria-label': `Quantity for ${item.title}` },
        el('button', { type: 'button', class: 'btn btn-secondary btn-small', 'data-cart-action': 'dec', 'data-id': id, 'aria-label': `Decrease quantity of ${item.title}` }, '\u2212'),
        el('span', { class: 'qty-value' }, String(item.qty)),
        el('button', { type: 'button', class: 'btn btn-secondary btn-small', 'data-cart-action': 'inc', 'data-id': id, 'aria-label': `Increase quantity of ${item.title}` }, '+')),
      el('p', { class: 'cart-line-total' }, formatPrice(item.price * item.qty)),
      el('button', { type: 'button', class: 'btn btn-secondary btn-small', 'data-cart-action': 'remove', 'data-id': id, 'aria-label': `Remove ${item.title} from cart` }, 'Remove'))));
  ui.empty.hidden = entries.length > 0;
  ui.clear.disabled = entries.length === 0;
  ui.total.textContent = formatPrice(cartTotal(cart));
  ui.count.textContent = String(cartCount(cart));
}
