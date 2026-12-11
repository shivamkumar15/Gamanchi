import { createHmac } from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultAdminStore } from './admin-store';
import {
  createCashfreeOrder,
  finalizePaidCheckout,
  parseCheckoutInput,
  quoteCheckout,
  verifyCashfreeWebhookSignature,
} from './cashfree';

const originalFetch = globalThis.fetch;

test('quoteCheckout computes authoritative prices and applies active discounts', () => {
  const state = createDefaultAdminStore();
  state.discounts.push({
    id: 'disc-1',
    code: 'GLOW10',
    description: '10% off',
    type: 'percentage',
    value: 10,
    minOrder: 300,
    usageCount: 0,
    usageLimit: 50,
    active: true,
    expiresAt: '2027-01-31',
  });

  const { quote, error } = quoteCheckout(
    state,
    [
      { variantId: '47792332570864', qty: 2 },
    ],
    'glow10',
  );
  assert.equal(error, undefined);
  assert.ok(quote);
  assert.equal(quote.subtotal, 498);
  assert.equal(quote.handlingFee, 26);
  assert.equal(quote.discountCode, 'GLOW10');
  assert.equal(quote.discountAmount, 50);
  assert.equal(quote.total, 474);

  state.discounts.push({
    id: 'disc-test1',
    code: 'TEST1RS',
    description: '₹1 test checkout',
    type: 'fixed',
    value: 500,
    minOrder: 0,
    usageCount: 0,
    usageLimit: 5,
    active: true,
    expiresAt: '2027-01-31',
  });
  const testQuote = quoteCheckout(state, [{ variantId: '47792332570864', qty: 1 }], 'test1rs');
  assert.equal(testQuote.quote?.subtotal, 249);
  assert.equal(testQuote.quote?.handlingFee, 26);
  assert.equal(testQuote.quote?.discountAmount, 248);
  assert.equal(testQuote.quote?.total, 27);
});

test('parseCheckoutInput rejects invalid Indian phone numbers and PIN codes', () => {
  const state = createDefaultAdminStore();
  const base = {
    customerName: 'Ananya Deshmukh',
    customerEmail: 'ananya@example.com',
    phone: '9820451290',
    shippingAddress: '14B Pali Hill',
    shippingCity: 'Mumbai',
    shippingState: 'Maharashtra',
    postcode: '400050',
    items: [{ variantId: '47792332570864', qty: 1 }],
  };

  assert.match(parseCheckoutInput(state, { ...base, phone: '12345' }).error ?? '', /10-digit/);
  assert.match(parseCheckoutInput(state, { ...base, phone: '9999999999' }).error ?? '', /real 10-digit/);
  assert.match(parseCheckoutInput(state, { ...base, postcode: '4000' }).error ?? '', /6-digit/);
  assert.match(parseCheckoutInput(state, { ...base, postcode: '123456' }).error ?? '', /real 6-digit PIN/);
  assert.match(parseCheckoutInput(state, { ...base, shippingState: 'Kerala' }).error ?? '', /does not belong/);
  assert.match(parseCheckoutInput(state, { ...base, customerName: 'asdf' }).error ?? '', /full name/);
  assert.match(parseCheckoutInput(state, { ...base, shippingCity: 'qwerty' }).error ?? '', /city/);
  assert.match(
    parseCheckoutInput(state, { ...base, shippingAddress: 'random' }).error ?? '',
    /street address/,
  );
  const ok = parseCheckoutInput(state, base);
  assert.ok(ok.pending);
  assert.match(ok.pending.cfOrderId, /^GAM_/);
  assert.equal(ok.pending.handlingFee, 26);
  assert.equal(ok.pending.total, 275);

  // Regression: a real locality-only address with no house-number digit must pass.
  const locality = parseCheckoutInput(state, {
    ...base,
    shippingAddress: 'Masaurhi, kashmirganj',
    shippingCity: 'Patna',
    shippingState: 'Bihar',
    postcode: '804452',
  });
  assert.equal(locality.error, undefined);
  assert.ok(locality.pending);
});

test('bundle variants price at the advertised offers', () => {
  const state = createDefaultAdminStore();
  const { quote } = quoteCheckout(state, [
    { variantId: '47852481413360', qty: 1 },
    { variantId: '47890000000001', qty: 1 },
    { variantId: '47890000000002', qty: 1 },
  ]);
  assert.equal(quote?.total, 399 + 499 + 649 + 26);
});

test('chosen bundle mix charges the pack price and deducts those bars', () => {
  const state = createDefaultAdminStore();
  state.products.find((p) => p.id === 'prod-kesar-haldi')!.stock = 10;
  state.products.find((p) => p.id === 'prod-neem-calm')!.stock = 10;
  const beforeKesar = state.products.find((p) => p.id === 'prod-kesar-haldi')!.stock;
  const beforeNeem = state.products.find((p) => p.id === 'prod-neem-calm')!.stock;

  // 1 Kesar + 2 Neem trial mix
  const { pending } = parseCheckoutInput(state, {
    customerName: 'Ananya Deshmukh',
    customerEmail: 'ananya@example.com',
    phone: '9820451290',
    shippingAddress: '14B Pali Hill',
    shippingCity: 'Mumbai',
    shippingState: 'Maharashtra',
    postcode: '400050',
    items: [{ variantId: '47890000000004', qty: 1 }],
  });
  assert.ok(pending);
  assert.equal(pending.subtotal, 499);
  assert.equal(pending.total, 525);
  assert.equal(pending.items[0].productId, 'GAM-P03-1K2N');

  finalizePaidCheckout(state, pending, 'cf_mix_1');
  assert.equal(state.products.find((p) => p.id === 'prod-kesar-haldi')!.stock, beforeKesar - 1);
  assert.equal(state.products.find((p) => p.id === 'prod-neem-calm')!.stock, beforeNeem - 2);
});

test('createCashfreeOrder sends order payload and returns payment_session_id', async () => {
  const state = createDefaultAdminStore();
  const { pending } = parseCheckoutInput(state, {
    customerName: 'Ananya Deshmukh',
    customerEmail: 'ananya@example.com',
    phone: '9820451290',
    shippingAddress: '14B Pali Hill',
    shippingCity: 'Mumbai',
    shippingState: 'Maharashtra',
    postcode: '400050',
    items: [{ variantId: '47852481413360', qty: 1 }],
  });
  assert.ok(pending);

  let capturedUrl = '';
  let capturedBody: Record<string, unknown> = {};
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    capturedUrl = String(url);
    capturedBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
    return new Response(
      JSON.stringify({ order_id: pending.cfOrderId, payment_session_id: 'session_abc123' }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  }) as typeof fetch;

  try {
    const res = await createCashfreeOrder(
      { appId: 'app_1', secretKey: 'sec_1', mode: 'sandbox' },
      pending,
      'https://gamanchis.com',
    );
    assert.equal(capturedUrl, 'https://sandbox.cashfree.com/pg/orders');
    assert.equal(capturedBody.order_amount, 425);
    assert.equal(res.paymentSessionId, 'session_abc123');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('verifyCashfreeWebhookSignature validates HMAC-SHA256 signatures strictly', async () => {
  const secret = 'test_cashfree_secret';
  const timestamp = '1733480000';
  const rawBody = JSON.stringify({ type: 'PAYMENT_SUCCESS_WEBHOOK', data: { order: { order_id: 'GAM_1' } } });
  const sig = createHmac('sha256', secret).update(`${timestamp}${rawBody}`).digest('base64');

  assert.equal(await verifyCashfreeWebhookSignature(secret, timestamp, rawBody, sig), true);
  assert.equal(await verifyCashfreeWebhookSignature(secret, timestamp, `${rawBody} `, sig), false);
  assert.equal(await verifyCashfreeWebhookSignature('wrong_secret', timestamp, rawBody, sig), false);
});

test('finalizePaidCheckout deducts stock, records shipping metadata, and stays idempotent', () => {
  const state = createDefaultAdminStore();
  state.products.find((p) => p.id === 'prod-kesar-haldi')!.stock = 10;
  state.products.find((p) => p.id === 'prod-neem-calm')!.stock = 10;
  const initialKesarStock = state.products.find((p) => p.id === 'prod-kesar-haldi')!.stock;
  const initialNeemStock = state.products.find((p) => p.id === 'prod-neem-calm')!.stock;

  const { pending } = parseCheckoutInput(state, {
    customerName: 'Kavya Rao',
    customerEmail: 'kavya@example.com',
    phone: '9988776655',
    shippingAddress: '22 Indiranagar',
    shippingCity: 'Bengaluru',
    shippingState: 'Karnataka',
    postcode: '560038',
    items: [{ variantId: '47852481413360', qty: 2 }],
  });
  assert.ok(pending);

  const first = finalizePaidCheckout(state, pending, 'cf_pay_1');
  const second = finalizePaidCheckout(state, pending, 'cf_pay_1');

  assert.equal(first.id, second.id);
  assert.equal(first.paymentMethod, 'Cashfree');
  assert.equal(first.handlingFee, 26);
  assert.equal(first.shippingPostcode, '560038');
  assert.equal(first.shippingState, 'Karnataka');
  assert.equal(first.customerPhone, '9988776655');
  assert.equal(state.products.find((p) => p.id === 'prod-kesar-haldi')!.stock, initialKesarStock - 2);
  assert.equal(state.products.find((p) => p.id === 'prod-neem-calm')!.stock, initialNeemStock - 2);
});
