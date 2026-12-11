import test from 'node:test';
import assert from 'node:assert/strict';
import type { AdminOrder } from '../src/lib/admin-types';
import { cancelShipment, createShipment, syncOrderChangeToShiprocket, syncOrderToShiprocket } from './shiprocket';

const originalFetch = globalThis.fetch;
const config = { email: 'store@example.com', password: 'secret', pickupLocation: 'Warehouse' };
const address = { postcode: '400001', state: 'Maharashtra', phone: '9876543210' };

const makeOrder = (): AdminOrder => ({
  id: 'SOA90001',
  customerId: 'cust-test',
  customerName: 'Ananya Deshmukh',
  customerEmail: 'ananya@example.com',
  customerPhone: '9876543210',
  shippingCity: 'Mumbai',
  shippingState: 'Maharashtra',
  shippingPostcode: '400001',
  shippingAddress: '14B Pali Hill, Bandra West',
  items: [{ productId: 'prod-kesar-haldi', name: 'Kesar Haldi Glow', qty: 1, price: 249, image: '' }],
  subtotal: 249,
  handlingFee: 0,
  discountCode: null,
  discountAmount: 0,
  total: 249,
  status: 'Processing',
  paymentMethod: 'UPI',
  notes: '',
  createdAt: '2026-12-04T14:20:00.000Z',
});

test('createShipment logs in, posts the mapped order and returns tracking ids', async () => {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    const body =
      String(url).endsWith('/auth/login')
        ? JSON.stringify({ token: 'jwt-token' })
        : JSON.stringify({ shipment_id: 42, awb_code: 'SR123456', courier_name: 'Delhivery' });
    return new Response(body, { status: 200, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;
  try {
    const order = makeOrder();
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
    assert.match(String(payload.order_date), /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
    assert.equal(payload.billing_customer_name, 'Ananya');
    assert.equal(payload.billing_last_name, 'Deshmukh');
    assert.equal(payload.billing_pincode, '400001');
    assert.equal(payload.billing_phone, '9876543210');
    assert.equal(payload.shipping_is_billing, true);
    const items = payload.order_items as Array<Record<string, unknown>>;
    assert.equal(items[0].units, order.items[0].qty);
    assert.equal(items[0].selling_price, order.items[0].price);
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
      createShipment(config, makeOrder(), { ...address, postcode: '123' }),
      /6-digit delivery PIN/,
    );
    assert.equal(called, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('createShipment surfaces detailed Shiprocket error messages', async () => {
  globalThis.fetch = (async (url: string | URL | Request) => {
    if (String(url).endsWith('/auth/login')) {
      return new Response(JSON.stringify({ token: 'jwt-token' }), { status: 200 });
    }
    return new Response(JSON.stringify({ message: 'Duplicate order ID' }), { status: 422 });
  }) as typeof fetch;
  try {
    await assert.rejects(
      createShipment(config, makeOrder(), address),
      /Duplicate order ID/,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('createShipment auto-resolves single Shiprocket pickup location on mismatch and retries', async () => {
  const seenPickups: string[] = [];
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    const u = String(url);
    if (u.endsWith('/auth/login')) {
      return new Response(JSON.stringify({ token: 'jwt-token' }), { status: 200 });
    }
    if (u.endsWith('/settings/company/pickup')) {
      return new Response(
        JSON.stringify({ data: { shipping_address: [{ pickup_location: 'Home' }] } }),
        { status: 200 },
      );
    }
    const body = JSON.parse(String(init?.body ?? '{}')) as { pickup_location?: string };
    seenPickups.push(body.pickup_location ?? '');
    if (body.pickup_location !== 'Home') {
      return new Response(JSON.stringify({ message: 'Wrong Pickup location entered.' }), { status: 200 });
    }
    return new Response(JSON.stringify({ shipment_id: 99, awb_code: 'AWB99' }), { status: 200 });
  }) as typeof fetch;
  try {
    const shipment = await createShipment(config, makeOrder(), address);
    assert.deepEqual(seenPickups, ['Warehouse', 'Home']);
    assert.equal(shipment.shipmentId, '99');
    assert.equal(shipment.awb, 'AWB99');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('createShipment lists valid pickup locations when multiple exist and none match', async () => {
  globalThis.fetch = (async (url: string | URL | Request) => {
    const u = String(url);
    if (u.endsWith('/auth/login')) {
      return new Response(JSON.stringify({ token: 'jwt-token' }), { status: 200 });
    }
    if (u.endsWith('/settings/company/pickup')) {
      return new Response(
        JSON.stringify({
          data: { shipping_address: [{ pickup_location: 'Home' }, { pickup_location: 'Office' }] },
        }),
        { status: 200 },
      );
    }
    return new Response(JSON.stringify({ message: 'Wrong Pickup location entered.' }), { status: 200 });
  }) as typeof fetch;
  try {
    await assert.rejects(
      createShipment(config, makeOrder(), address),
      /Valid Shiprocket nicknames: Home, Office/,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

const okJson = (data: unknown) =>
  new Response(JSON.stringify(data), { status: 200, headers: { 'Content-Type': 'application/json' } });

test('cancelShipment cancels by AWB when an AWB exists', async () => {
  const calls: Array<{ url: string; body: string }> = [];
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), body: String(init?.body ?? '') });
    return okJson(String(url).endsWith('/auth/login') ? { token: 'jwt' } : { success: true });
  }) as typeof fetch;
  try {
    await cancelShipment(config, {
      shipmentId: '42',
      shiprocketOrderId: '777',
      awb: 'SR123',
      courier: 'Delhivery',
      trackingUrl: '',
      createdAt: '2026-12-04T00:00:00.000Z',
    });
    assert.match(calls[1].url, /orders\/cancel\/shipment\/awbs$/);
    assert.deepEqual(JSON.parse(calls[1].body), { awbs: ['SR123'] });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('cancelShipment cancels by Shiprocket order id when no AWB exists', async () => {
  const calls: Array<{ url: string; body: string }> = [];
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), body: String(init?.body ?? '') });
    return okJson(String(url).endsWith('/auth/login') ? { token: 'jwt' } : { success: true });
  }) as typeof fetch;
  try {
    await cancelShipment(config, {
      shipmentId: '42',
      shiprocketOrderId: '777',
      awb: '',
      courier: '',
      trackingUrl: '',
      createdAt: '2026-12-04T00:00:00.000Z',
    });
    assert.match(calls[1].url, /orders\/cancel$/);
    assert.deepEqual(JSON.parse(calls[1].body), { ids: [777] });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('syncOrderChangeToShiprocket cancels remotely when admin cancels a shipped order', async () => {
  globalThis.fetch = (async (url: string | URL | Request) =>
    okJson(String(url).endsWith('/auth/login') ? { token: 'jwt' } : { success: true })) as typeof fetch;
  try {
    const order = makeOrder();
    order.status = 'Cancelled';
    order.shipment = { shipmentId: '42', awb: 'SR123', courier: 'Delhivery', trackingUrl: '', createdAt: '2026-12-04T00:00:00.000Z' };
    const result = await syncOrderChangeToShiprocket(config, order, { prev: { ...order, status: 'Shipped' } });
    assert.equal(result.action, 'cancelled');
    assert.equal(result.error, undefined);
    assert.ok(order.shipment.cancelledAt);
    assert.ok(order.shipment.lastSyncedAt);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('syncOrderChangeToShiprocket creates a shipment when admin marks an order Shipped', async () => {
  globalThis.fetch = (async (url: string | URL | Request) =>
    okJson(
      String(url).endsWith('/auth/login')
        ? { token: 'jwt' }
        : { shipment_id: 42, order_id: 777, awb_code: 'SR999', courier_name: 'Delhivery' },
    )) as typeof fetch;
  try {
    const order = makeOrder();
    order.status = 'Shipped';
    const result = await syncOrderChangeToShiprocket(config, order, {});
    assert.equal(result.action, 'created');
    assert.equal(order.shipment?.shipmentId, '42');
    assert.equal(order.shipment?.shiprocketOrderId, '777');
    assert.equal(order.shipment?.awb, 'SR999');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('syncOrderChangeToShiprocket pushes shipping edits via orders/update/adhoc', async () => {
  const calls: Array<{ url: string; body: string }> = [];
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), body: String(init?.body ?? '') });
    return okJson(String(url).endsWith('/auth/login') ? { token: 'jwt' } : { order_id: 777, success: true });
  }) as typeof fetch;
  try {
    const order = makeOrder();
    order.shipment = { shipmentId: '42', awb: 'SR123', courier: 'Delhivery', trackingUrl: '', createdAt: '2026-12-04T00:00:00.000Z' };
    const prev = { ...order };
    order.shippingPostcode = '110001';
    order.shippingCity = 'New Delhi';
    const result = await syncOrderChangeToShiprocket(config, order, { prev });
    assert.equal(result.action, 'updated');
    assert.match(calls[1].url, /orders\/update\/adhoc$/);
    const payload = JSON.parse(calls[1].body) as Record<string, unknown>;
    assert.equal(payload.billing_pincode, '110001');
    assert.equal(payload.billing_city, 'New Delhi');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('syncOrderToShiprocket stamps syncError on the order when creation fails (no shipment to attach it to)', async () => {
  globalThis.fetch = (async (url: string | URL | Request) => {
    if (String(url).endsWith('/auth/login')) {
      return new Response(JSON.stringify({ token: 'jwt-token' }), { status: 200 });
    }
    return new Response(JSON.stringify({ message: 'Wrong Pickup location entered.' }), { status: 422 });
  }) as typeof fetch;
  try {
    const order = makeOrder();
    await syncOrderToShiprocket(config, order);
    assert.equal(order.shipment, undefined);
    assert.match(order.syncError ?? '', /Wrong Pickup location/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('syncOrderChangeToShiprocket with forceUpdate creates a shipment for a Processing order missing one', async () => {
  globalThis.fetch = (async (url: string | URL | Request) =>
    okJson(
      String(url).endsWith('/auth/login')
        ? { token: 'jwt' }
        : { shipment_id: 43, order_id: 778, awb_code: 'SR1000', courier_name: 'Delhivery' },
    )) as typeof fetch;
  try {
    const order = makeOrder();
    assert.equal(order.status, 'Processing');
    const result = await syncOrderChangeToShiprocket(config, order, { forceUpdate: true, refreshTracking: true });
    // Tracking refresh runs after create; mock returns adhoc payload for track too, mapped status stays undefined-safe.
    assert.equal(result.action, 'created');
    assert.equal(order.shipment?.shipmentId, '43');
    assert.equal(order.syncError, undefined);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('syncOrderChangeToShiprocket reports errors without throwing when Shiprocket is unconfigured', async () => {
  globalThis.fetch = (async () => {
    throw new Error('should not be called');
  }) as typeof fetch;
  try {
    const order = makeOrder();
    order.status = 'Cancelled';
    order.shipment = { shipmentId: '42', awb: 'SR123', courier: '', trackingUrl: '', createdAt: '2026-12-04T00:00:00.000Z' };
    const result = await syncOrderChangeToShiprocket({}, order, {});
    assert.match(result.error ?? '', /not configured/);
    assert.equal(order.shipment.syncError, 'Shiprocket is not configured.');
    assert.equal(order.shipment.cancelledAt, undefined);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
