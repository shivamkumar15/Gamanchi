import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addItem,
  cartCount,
  cartTotal,
  parseCart,
  removeItem,
  repriceItems,
  setQty,
  type CartItem,
} from './cart-store';

const soap: Omit<CartItem, 'qty'> = {
  variantId: '47792332570864',
  title: 'KESAR HALDI GLOW | Pack of 1',
  price: 199,
  compareAt: 299,
  image: '/src/assets/images/soap_haldi_bar_3d_1795627426027.jpg',
};

test('adding the same variant merges quantities', () => {
  const once = addItem([], soap);
  const twice = addItem(once, soap);
  assert.equal(twice.length, 1);
  assert.equal(twice[0].qty, 2);
});

test('quantity is capped and dropping to zero removes the line', () => {
  const many = addItem([], soap, 500);
  assert.equal(many[0].qty, 99);
  assert.deepEqual(setQty(many, soap.variantId, 0), []);
  assert.deepEqual(removeItem(many, soap.variantId), []);
});

test('count and total follow quantities', () => {
  const items = addItem(addItem([], soap), soap, 2);
  assert.equal(cartCount(items), 3);
  assert.equal(cartTotal(items), 597);
});

test('stored carts reprice to the current catalog', () => {
  const [item] = repriceItems([{ ...soap, qty: 1 }]);
  assert.equal(item.price, 249);
  assert.equal(item.compareAt, 299);
});

test('stored carts drop malformed or tampered entries', () => {
  const parsed = parseCart(
    JSON.stringify([
      { ...soap, qty: 2 },
      { ...soap, variantId: 'not-a-number', qty: 1 },
      { ...soap, variantId: '111', title: '', qty: 1 },
      { ...soap, variantId: '222', price: -5, qty: 1 },
      { ...soap, variantId: '333', qty: 0 },
      { ...soap, variantId: '444', qty: 1.5 },
      { ...soap, variantId: '555', qty: 1000 },
      { ...soap, variantId: '666', image: 'javascript:alert(1)', qty: 1 },
    ]),
  );
  assert.deepEqual(
    parsed.map((item) => [item.variantId, item.qty, item.image]),
    [
      ['47792332570864', 2, soap.image],
      ['555', 99, soap.image],
      ['666', 1, null],
    ],
  );
  assert.deepEqual(parseCart('{broken'), []);
  assert.deepEqual(parseCart('{"nope":true}'), []);
});
