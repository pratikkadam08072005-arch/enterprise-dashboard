/**
 * api.js: REST client for the Fake Store API (https://fakestoreapi.com).
 *
 * Responsibilities
 *  - async/await fetch with a per-request timeout and cancellation (AbortController)
 *  - retry with exponential backoff for transient failures (network, timeout, 5xx, 429)
 *  - typed errors (ApiError.kind) so the UI can show friendly messages
 *  - normalising and validating payloads before they reach the rest of the app
 *
 * To use another API, change API_BASE and the two getters at the bottom.
 */

export const API_BASE = 'https://fakestoreapi.com';

/** Mutable so tests (and curious developers) can tune behaviour. */
export const defaults = { timeout: 8000, retries: 2, retryDelay: 500 };

export class ApiError extends Error {
  /**
   * @param {string} message technical message (for logs)
   * @param {{kind?: 'network'|'timeout'|'http'|'parse'|'abort'|'unknown', status?: number|null, cause?: unknown}} [info]
   */
  constructor(message, { kind = 'unknown', status = null, cause } = {}) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
    this.status = status;
    if (cause) { this.cause = cause; }
  }

  /** Plain-language explanation that is safe to show to end users. */
  get userMessage() {
    switch (this.kind) {
      case 'timeout': return 'The server took too long to respond.';
      case 'network': return 'We could not reach the server. Check your internet connection.';
      case 'parse': return 'The server sent data we could not understand.';
      case 'http':
        if (this.status === 404) { return 'The requested data was not found (error 404).'; }
        if (this.status === 429) { return 'Too many requests right now. Please wait a moment.'; }
        if (this.status >= 500) { return `The service is having problems (error ${this.status}).`; }
        return `The request was rejected (error ${this.status}).`;
      default: return 'Something went wrong while loading data.';
    }
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const isRetryable = (err) =>
  err.kind === 'network' || err.kind === 'timeout' ||
  (err.kind === 'http' && (err.status >= 500 || err.status === 429));

/** One HTTP attempt with timeout + external cancellation. */
async function attempt(url, { signal, timeout }) {
  const controller = new AbortController();
  let timedOut = false;
  const onAbort = () => controller.abort();

  if (signal) {
    if (signal.aborted) { throw new ApiError('Request cancelled', { kind: 'abort' }); }
    signal.addEventListener('abort', onAbort, { once: true });
  }
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, timeout);

  try {
    let res;
    try {
      res = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    } catch (cause) {
      if (timedOut) { throw new ApiError('Request timed out', { kind: 'timeout', cause }); }
      if (signal && signal.aborted) { throw new ApiError('Request cancelled', { kind: 'abort', cause }); }
      throw new ApiError('Network error', { kind: 'network', cause });
    }
    if (!res.ok) { throw new ApiError(`HTTP ${res.status}`, { kind: 'http', status: res.status }); }
    try {
      return await res.json();
    } catch (cause) {
      throw new ApiError('Response was not valid JSON', { kind: 'parse', cause });
    }
  } finally {
    clearTimeout(timer);
    if (signal) { signal.removeEventListener('abort', onAbort); }
  }
}

/**
 * GET a JSON resource, retrying transient failures.
 * @param {string} path e.g. '/products'
 * @param {{signal?: AbortSignal, timeout?: number, retries?: number, retryDelay?: number}} [options]
 */
export async function request(path, options = {}) {
  const { signal, timeout = defaults.timeout, retries = defaults.retries, retryDelay = defaults.retryDelay } = options;
  let lastError;
  for (let i = 0; i <= retries; i += 1) {
    try {
      return await attempt(API_BASE + path, { signal, timeout });
    } catch (err) {
      lastError = err instanceof ApiError ? err : new ApiError('Unexpected error', { cause: err });
      if (!isRetryable(lastError) || i === retries) { throw lastError; }
      await sleep(retryDelay * 2 ** i);
    }
  }
  throw lastError;
}

/** Coerce one raw API record into the shape the UI relies on, or null if unusable. */
export function normalizeProduct(raw) {
  if (!raw || typeof raw !== 'object') { return null; }
  const id = Number(raw.id);
  const price = Number(raw.price);
  if (!Number.isFinite(id) || !Number.isFinite(price) || typeof raw.title !== 'string') { return null; }
  const rate = Number(raw.rating && raw.rating.rate);
  const count = Number(raw.rating && raw.rating.count);
  return {
    id,
    title: raw.title.trim(),
    price,
    description: typeof raw.description === 'string' ? raw.description : '',
    category: typeof raw.category === 'string' ? raw.category : 'other',
    image: typeof raw.image === 'string' ? raw.image : '',
    rating: { rate: Number.isFinite(rate) ? rate : 0, count: Number.isFinite(count) ? count : 0 },
  };
}

/** @returns {Promise<ReturnType<typeof normalizeProduct>[]>} */
export async function getProducts(options) {
  const data = await request('/products', options);
  if (!Array.isArray(data)) { throw new ApiError('Expected an array of products', { kind: 'parse' }); }
  const products = data.map(normalizeProduct).filter(Boolean);
  if (data.length > 0 && products.length === 0) { throw new ApiError('No usable products in response', { kind: 'parse' }); }
  return products;
}

/** @returns {Promise<string[]>} */
export async function getCategories(options) {
  const data = await request('/products/categories', options);
  if (!Array.isArray(data)) { throw new ApiError('Expected an array of categories', { kind: 'parse' }); }
  return data.filter((c) => typeof c === 'string');
}
