/**
 * filters.js: pure functions for searching, categorising and sorting.
 * No DOM, no storage, so they are trivial to unit test.
 */

/** Lower-case and strip accents so "Café" matches "cafe". */
export function normalize(text) {
  return String(text).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

/**
 * Keep products in `category` (or all) that contain every search word
 * in their title, description or category.
 */
export function filterProducts(products, { query = '', category = 'all' } = {}) {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  return products.filter((p) => {
    if (category !== 'all' && p.category !== category) { return false; }
    if (terms.length === 0) { return true; }
    const haystack = normalize(`${p.title} ${p.description} ${p.category}`);
    return terms.every((t) => haystack.includes(t));
  });
}

const COMPARATORS = {
  'price-asc': (a, b) => a.price - b.price || a.id - b.id,
  'price-desc': (a, b) => b.price - a.price || a.id - b.id,
  'rating-desc': (a, b) => b.rating.rate - a.rating.rate || b.rating.count - a.rating.count || a.id - b.id,
  'name-asc': (a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }) || a.id - b.id,
};

/** Returns a new sorted array. 'featured' keeps the order the API sent. */
export function sortProducts(products, sortKey = 'featured') {
  const compare = COMPARATORS[sortKey];
  return compare ? [...products].sort(compare) : [...products];
}

/** @returns {{category: string, count: number}[]} ordered like `categories`, unknown ones appended. */
export function categoryCounts(products, categories = []) {
  const counts = new Map(categories.map((c) => [c, 0]));
  products.forEach((p) => counts.set(p.category, (counts.get(p.category) || 0) + 1));
  return [...counts].map(([category, count]) => ({ category, count }));
}

/** "men's clothing" becomes "Men's clothing" */
export const formatCategory = (c) => (c ? c.charAt(0).toUpperCase() + c.slice(1) : '');

export const formatPrice = (n) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);

export function debounce(fn, ms = 200) {
  let timer;
  const debounced = (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), ms); };
  debounced.cancel = () => clearTimeout(timer);
  return debounced;
}
