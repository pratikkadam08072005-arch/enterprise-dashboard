/**
 * state.js: a tiny observable store plus pure cart helpers.
 *
 * Components never mutate state directly. They call store.setState(), the store
 * swaps in a new object, and subscribers decide what to re-render.
 */

export function createStore(initialState) {
  let state = initialState;
  const subscribers = new Set();
  return {
    getState: () => state,
    /** @param {object | ((s: object) => object)} patch */
    setState(patch) {
      const prev = state;
      state = { ...prev, ...(typeof patch === 'function' ? patch(prev) : patch) };
      subscribers.forEach((fn) => fn(state, prev));
    },
    /** @returns {() => void} unsubscribe */
    subscribe(fn) {
      subscribers.add(fn);
      return () => subscribers.delete(fn);
    },
  };
}

/* ---- Cart: immutable helpers, cart = { [id]: { qty, title, price, image } } ---- */

export const MAX_QTY = 99;
const cents = (n) => Math.round(n * 100) / 100;

export function addItem(cart, product, qty = 1) {
  const key = String(product.id);
  const current = cart[key] ? cart[key].qty : 0;
  return {
    ...cart,
    [key]: { qty: Math.min(MAX_QTY, current + qty), title: product.title, price: product.price, image: product.image },
  };
}

export function setQuantity(cart, id, qty) {
  const key = String(id);
  if (!cart[key]) { return cart; }
  if (qty <= 0) { return removeItem(cart, id); }
  return { ...cart, [key]: { ...cart[key], qty: Math.min(MAX_QTY, qty) } };
}

export function removeItem(cart, id) {
  const { [String(id)]: removed, ...rest } = cart;
  return rest;
}

export const clearCart = () => ({});
export const cartCount = (cart) => Object.values(cart).reduce((sum, item) => sum + item.qty, 0);
export const cartTotal = (cart) => cents(Object.values(cart).reduce((sum, item) => sum + item.price * item.qty, 0));
