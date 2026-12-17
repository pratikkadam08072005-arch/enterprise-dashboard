import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addItem, setQuantity, removeItem, clearCart, cartCount, cartTotal, createStore, MAX_QTY } from '../js/state.js';

const a = { id: 1, title: 'A', price: 10.1, image: '' };
const b = { id: 2, title: 'B', price: 0.2, image: '' };

test('addItem increments quantity and is immutable', () => {
  const c1 = addItem({}, a);
  const c2 = addItem(c1, a);
  assert.equal(c1['1'].qty, 1);
  assert.equal(c2['1'].qty, 2);
});

test('quantity is capped and non-positive removes', () => {
  let cart = addItem({}, a, 500);
  assert.equal(cart['1'].qty, MAX_QTY);
  cart = setQuantity(cart, 1, 0);
  assert.deepEqual(cart, {});
});

test('totals avoid floating point drift', () => {
  const cart = addItem(addItem(addItem({}, a), b), b);
  assert.equal(cartCount(cart), 3);
  assert.equal(cartTotal(cart), 10.5);
  assert.equal(cartTotal(removeItem(cart, 2)), 10.1);
  assert.deepEqual(clearCart(), {});
});

test('store notifies subscribers with next and previous state', () => {
  const store = createStore({ n: 0 });
  const seen = [];
  const off = store.subscribe((s, p) => seen.push([p.n, s.n]));
  store.setState({ n: 1 });
  store.setState((s) => ({ n: s.n + 1 }));
  off();
  store.setState({ n: 99 });
  assert.deepEqual(seen, [[0, 1], [1, 2]]);
});
