import test from 'node:test';
import assert from 'node:assert/strict';
import { checkoutUrl, formatPrice, STORE_URL } from './shopify';

test('checkout permalink carries every valid line', () => {
  assert.equal(
    checkoutUrl([
      { variantId: '47792332570864', qty: 2 },
      { variantId: '47803195523312', qty: 1 },
    ]),
    `${STORE_URL}/cart/47792332570864:2,47803195523312:1`,
  );
});

test('checkout permalink drops invalid lines and clamps quantities', () => {
  assert.equal(
    checkoutUrl([
      { variantId: 'abc', qty: 1 },
      { variantId: '123', qty: 0 },
      { variantId: '456', qty: 500 },
    ]),
    `${STORE_URL}/cart/456:99`,
  );
});

test('prices render in the store currency', () => {
  assert.equal(formatPrice(199), 'Rs. 199');
  assert.equal(formatPrice(1250), 'Rs. 1,250');
});
