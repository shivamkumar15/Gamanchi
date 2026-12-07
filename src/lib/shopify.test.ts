import test from 'node:test';
import assert from 'node:assert/strict';
import { FALLBACK_CATALOG, fetchCatalog, formatPrice } from './shopify';

test('prices render in the store currency', () => {
  assert.equal(formatPrice(249), 'Rs. 249');
  assert.equal(formatPrice(1250), 'Rs. 1,250');
});

test('catalog provides valid products with images, offline', async () => {
  assert.ok(FALLBACK_CATALOG.length >= 2);
  for (const product of FALLBACK_CATALOG) {
    assert.match(product.variantId, /^\d+$/);
    assert.ok(product.title.length > 0);
    assert.ok(product.price > 0);
    assert.ok(product.image && (product.image.startsWith('/') || product.image.startsWith('https://')));
  }

  const origFetch = globalThis.fetch;
  globalThis.fetch = (() => Promise.reject(new Error('offline'))) as unknown as typeof fetch;
  try {
    const products = await fetchCatalog();
    assert.deepEqual(products, [...FALLBACK_CATALOG]);
  } finally {
    globalThis.fetch = origFetch;
  }
});
