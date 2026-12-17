import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { getProducts, getCategories, request, ApiError, normalizeProduct } from '../js/api.js';

const realFetch = globalThis.fetch;
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const fast = { retryDelay: 1 };
let calls;
beforeEach(() => { calls = 0; });
afterEach(() => { globalThis.fetch = realFetch; });

test('getProducts normalises records and drops unusable ones', async () => {
  globalThis.fetch = async () => json([{ id: '1', title: ' Hat ', price: '9.5' }, { nope: true }, null]);
  const products = await getProducts(fast);
  assert.equal(products.length, 1);
  assert.deepEqual(products[0], { id: 1, title: 'Hat', price: 9.5, description: '', category: 'other', image: '', rating: { rate: 0, count: 0 } });
});

test('retries transient 5xx errors and then succeeds', async () => {
  globalThis.fetch = async () => { calls += 1; return calls < 3 ? json({}, 503) : json(['a', 'b']); };
  assert.deepEqual(await getCategories(fast), ['a', 'b']);
  assert.equal(calls, 3);
});

test('does not retry 404 and exposes a friendly message', async () => {
  globalThis.fetch = async () => { calls += 1; return json({}, 404); };
  await assert.rejects(request('/missing', fast), (err) => {
    assert.ok(err instanceof ApiError);
    assert.equal(err.kind, 'http');
    assert.equal(err.status, 404);
    assert.match(err.userMessage, /not found/i);
    return true;
  });
  assert.equal(calls, 1);
});

test('network failures become kind=network after retries are exhausted', async () => {
  globalThis.fetch = async () => { calls += 1; throw new TypeError('Failed to fetch'); };
  await assert.rejects(request('/x', { ...fast, retries: 2 }), (err) => err.kind === 'network');
  assert.equal(calls, 3);
});

test('timeouts are reported as kind=timeout', async () => {
  globalThis.fetch = (url, { signal }) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))));
  await assert.rejects(request('/slow', { ...fast, timeout: 20, retries: 0 }), (err) => err.kind === 'timeout');
});

test('caller cancellation is kind=abort and is not retried', async () => {
  const controller = new AbortController();
  globalThis.fetch = (url, { signal }) => { calls += 1; return new Promise((_, reject) => signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))); };
  const pending = request('/x', { ...fast, signal: controller.signal, timeout: 1000 });
  controller.abort();
  await assert.rejects(pending, (err) => err.kind === 'abort');
  assert.equal(calls, 1);
});

test('invalid JSON and wrong shapes are parse errors', async () => {
  globalThis.fetch = async () => new Response('<html>oops</html>', { status: 200 });
  await assert.rejects(getProducts({ ...fast, retries: 0 }), (err) => err.kind === 'parse');
  globalThis.fetch = async () => json({ not: 'an array' });
  await assert.rejects(getCategories({ ...fast, retries: 0 }), (err) => err.kind === 'parse');
});

test('normalizeProduct rejects junk', () => {
  assert.equal(normalizeProduct(null), null);
  assert.equal(normalizeProduct({ id: 1, title: 'x', price: 'abc' }), null);
});
