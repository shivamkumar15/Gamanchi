import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultAdminStore } from './admin-store';
import { createShipment } from './shiprocket';

const originalFetch = globalThis.fetch;
const config = { email: 'store@example.com', password: 'secret', pickupLocation: 'Warehouse' };
const address = { postcode: '400001', state: 'Maharashtra', phone: '9876543210' };

test('createShipment logs in, posts the mapped order and returns tracking ids', async () => {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    const body =
      String(url).endsWith('/auth/login')
        ? JSON.stringify({ token: 'jwt-token' })
        : JSON.stringify({ shipment_id: 42, awb: 'SR123456', courier_name: 'Delhivery' });
    return new Response(body, { status: 200, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;
  try {
    const order = createDefaultAdminStore().orders[0];
    const shipment = await createShipment(config, order, address);
    assert.equal(shipment.shipmentId, '42');
    assert.equal(shipment.awb, 'SR123456');
    assert.equal(shipment.trackingUrl, 'https://shiprocket.co/tracking/SR123456');

    assert.equal(calls.length, 2);
    const create = calls[1];
    assert.match(create.url, /orders\/create\/adhoc$/);
    const headers = create.init.headers as Record<string, string>;
    assert.equal(headers.Authorization, 'Bearer jwt-token');
    const payload = JSON.parse(create.init.body as string) as Record<string, unknown>;
    assert.equal(payload.order_id, order.id);
    assert.equal(payload.shipping_postcode, '400001');
    assert.equal(payload.shipping_phone, '9876543210');
    assert.equal(payload.channel, 'Manual');
    assert.equal(payload.payment_method, order.paymentMethod === 'COD' ? 'COD' : 'Prepaid');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('createShipment rejects bad addresses before calling Shiprocket', async () => {
  let called = false;
  globalThis.fetch = (async () => {
    called = true;
    throw new Error('should not be called');
  }) as typeof fetch;
  try {
    await assert.rejects(
      createShipment(config, createDefaultAdminStore().orders[0], { ...address, postcode: '123' }),
      /6-digit delivery PIN/,
    );
    assert.equal(called, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('createShipment surfaces a failed login without continuing', async () => {
  globalThis.fetch = (async () => new Response('{}', { status: 401 })) as typeof fetch;
  try {
    await assert.rejects(
      createShipment(config, createDefaultAdminStore().orders[0], address),
      /login failed \(401\)/,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
