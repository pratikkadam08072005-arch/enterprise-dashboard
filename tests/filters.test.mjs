import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { filterProducts, sortProducts, categoryCounts, formatCategory, normalize, debounce } from '../js/filters.js';

const products = JSON.parse(readFileSync(new URL('./fixtures/products.json', import.meta.url)));

test('normalize strips accents and case', () => {
  assert.equal(normalize('  Café  '), 'cafe');
});

test('search matches title, description and category, case-insensitively', () => {
  assert.deepEqual(filterProducts(products, { query: 'JACKET' }).map((p) => p.id), [3, 11, 12]);
  assert.deepEqual(filterProducts(products, { query: 'ssd' }).map((p) => p.id), [9]);
  assert.deepEqual(filterProducts(products, { query: 'jewelery' }).length, 3);
});

test('every search word must match', () => {
  assert.deepEqual(filterProducts(products, { query: 'jacket women' }).map((p) => p.id), [11, 12]);
  assert.equal(filterProducts(products, { query: 'zzzz' }).length, 0);
});

test('category filter combines with search', () => {
  assert.equal(filterProducts(products, { category: 'electronics' }).length, 3);
  assert.deepEqual(filterProducts(products, { category: "men's clothing", query: 'jacket' }).map((p) => p.id), [3]);
});

test('sorting does not mutate the input and handles each key', () => {
  const copy = [...products];
  assert.equal(sortProducts(products, 'price-asc')[0].id, 7);
  assert.equal(sortProducts(products, 'price-desc')[0].id, 10);
  assert.equal(sortProducts(products, 'rating-desc')[0].id, 3);
  assert.equal(sortProducts(products, 'name-asc')[0].title.startsWith('BIYLACLESEN'), true);
  assert.deepEqual(sortProducts(products, 'featured').map((p) => p.id), copy.map((p) => p.id));
  assert.deepEqual(products, copy);
});

test('categoryCounts keeps API order and counts items', () => {
  const counts = categoryCounts(products, ['electronics', 'jewelery']);
  assert.deepEqual(counts.slice(0, 2), [{ category: 'electronics', count: 3 }, { category: 'jewelery', count: 3 }]);
  assert.equal(counts.length, 4);
});

test('formatCategory capitalises', () => {
  assert.equal(formatCategory("men's clothing"), "Men's clothing");
});

test('debounce only fires once for a burst', async () => {
  let calls = 0;
  const fn = debounce(() => { calls += 1; }, 20);
  fn(); fn(); fn();
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(calls, 1);
});
