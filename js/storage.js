/**
 * storage.js: safe localStorage wrapper.
 *
 * localStorage can be missing (private mode, blocked cookies), full, or contain junk.
 * Every function here swallows those failures and falls back to an in-memory Map,
 * so the app keeps working, it just stops persisting.
 */

const PREFIX = 'nw:';
export const CACHE_TTL_MS = 10 * 60 * 1000;

const memory = new Map();
const backend = (() => {
  try {
    const s = globalThis.localStorage;
    const probe = `${PREFIX}probe`;
    s.setItem(probe, '1');
    s.removeItem(probe);
    return s;
  } catch (e) {
    return null;
  }
})();

export function read(key, fallback = null) {
  try {
    const raw = backend ? backend.getItem(PREFIX + key) : memory.get(key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch (e) {
    return fallback;
  }
}

export function write(key, value) {
  const raw = JSON.stringify(value);
  try {
    if (backend) { backend.setItem(PREFIX + key, raw); } else { memory.set(key, raw); }
    return true;
  } catch (e) {
    memory.set(key, raw); // quota exceeded: keep for this session only
    return false;
  }
}

export function remove(key) {
  try { if (backend) { backend.removeItem(PREFIX + key); } } catch (e) { /* ignore */ }
  memory.delete(key);
}

/* ---- API response cache (stale-while-error) ---- */

export function cacheSet(key, data) {
  return write(`cache:${key}`, { savedAt: Date.now(), data });
}

/** @returns {{data: unknown, savedAt: number, fresh: boolean} | null} */
export function cacheGet(key, maxAgeMs = CACHE_TTL_MS) {
  const entry = read(`cache:${key}`);
  if (!entry || typeof entry.savedAt !== 'number' || entry.data == null) { return null; }
  return { data: entry.data, savedAt: entry.savedAt, fresh: Date.now() - entry.savedAt < maxAgeMs };
}

/* ---- Typed accessors for app state ---- */

/** Cart shape: { [productId]: { qty, title, price, image } } (validated on read). */
export function readCart() {
  const raw = read('cart', {});
  const clean = {};
  if (raw && typeof raw === 'object') {
    Object.entries(raw).forEach(([id, item]) => {
      const qty = Math.floor(Number(item && item.qty));
      const price = Number(item && item.price);
      if (qty > 0 && qty <= 99 && Number.isFinite(price) && typeof item.title === 'string') {
        clean[id] = { qty, title: item.title, price, image: typeof item.image === 'string' ? item.image : '' };
      }
    });
  }
  return clean;
}
export const writeCart = (cart) => write('cart', cart);

const SORT_KEYS = ['featured', 'price-asc', 'price-desc', 'rating-desc', 'name-asc'];
export function readPrefs() {
  const raw = read('prefs', {});
  return {
    category: typeof raw.category === 'string' ? raw.category : 'all',
    sort: SORT_KEYS.includes(raw.sort) ? raw.sort : 'featured',
  };
}
export const writePrefs = (prefs) => write('prefs', prefs);
