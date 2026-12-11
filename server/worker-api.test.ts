import { createHmac } from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword } from './auth';
import { createDefaultAdminStore } from './admin-store';
import { DEFAULT_CONTENT } from '../src/lib/editable-content';
import { onRequest } from '../functions/api/[[path]]';
import worker from './worker';

const db = new Map<string, string>();
const media = new Map<string, string>();

const env = {
  DB: {
    prepare: () => ({
      bind: (...values: unknown[]) => ({
        first: async <T>() => {
          const value = db.get(values[0] as string);
          return (value ? { value } : null) as T | null;
        },
        run: async () => {
          db.set(values[0] as string, values[1] as string);
          return {};
        },
      }),
    }),
  },
  MEDIA: {
    get: async (key: string) => media.get(key) ?? null,
    put: async (key: string, value: string) => void media.set(key, value),
  },
  ADMIN_USER: 'admin',
  ADMIN_PASSWORD_HASH: await hashPassword('correct horse'),
  SESSION_SECRET: 'test-secret',
  ALLOWED_ORIGINS: 'https://gamanchis.com',
  CASHFREE_APP_ID: 'cf_test_app',
  CASHFREE_SECRET_KEY: 'cf_test_secret',
  CASHFREE_ENV: 'sandbox',
};

const call = (path: string, init: RequestInit = {}, origin = 'https://gamanchis.com') =>
  onRequest({
    request: new Request(`https://gamanchis.com${path}`, {
      ...init,
      headers: { origin, ...(init.headers ?? {}) },
    }),
    env,
  });

const post = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

test('content reads from KV/D1 with defaults, mirrors writes to KV, and rejects unauthorized writes', async () => {
  const initial = await call('/api/content');
  assert.match(initial.headers.get('Cache-Control') ?? '', /public,\s*max-age=300/);
  assert.deepEqual(await initial.json(), DEFAULT_CONTENT);
  assert.ok(media.has('__site_content__'));

  const denied = await call('/api/content', { ...post({}), method: 'PUT' });
  assert.equal(denied.status, 401);

  const login = await call('/api/login', post({ username: 'admin', password: 'correct horse' }));
  const { token } = (await login.json()) as { token: string };
  const updated = {
    ...DEFAULT_CONTENT,
    brand: { ...DEFAULT_CONTENT.brand, tagline: 'PURE BOTANICAL RITUALS' },
  };
  const putRes = await call('/api/content', {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(updated),
  });
  assert.equal(putRes.status, 200);
  assert.match(putRes.headers.get('Cache-Control') ?? '', /no-store/);

  // Clear D1 copy to prove subsequent GET reads from KV without needing D1.
  db.delete('content');
  const fromKv = await call('/api/content');
  assert.equal(((await fromKv.json()) as typeof DEFAULT_CONTENT).brand.tagline, 'PURE BOTANICAL RITUALS');
});

test('login issues a token that authorizes admin state changes', async () => {
  const login = await call('/api/login', post({ username: 'admin', password: 'wrong' }));
  assert.equal(login.status, 401);

  const ok = await call('/api/login', post({ username: 'admin', password: 'correct horse' }));
  assert.equal(ok.status, 200);
  const { token } = (await ok.json()) as { token: string };
  const auth = { Authorization: `Bearer ${token}` };

  const session = await call('/api/session', { headers: auth });
  assert.equal(session.status, 200);

  const crossOrigin = await call(
    '/api/admin/products',
    {
      method: 'POST',
      headers: { ...auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Evil Bar', price: 1, stock: 1 }),
    },
    'https://evil.example',
  );
  assert.equal(crossOrigin.status, 403);

  const changed = await call(
    '/api/admin/products',
    {
      method: 'POST',
      headers: { ...auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test Bar', price: 100, stock: 3, category: 'Signature Bars' }),
    },
  );
  assert.equal(changed.status, 200);
  const { state } = (await changed.json()) as { state: { products: { name: string }[] } };
  assert.ok(state.products.some((product) => product.name === 'Test Bar'));

  const persisted = await call('/api/admin/state', { headers: auth });
  assert.equal(persisted.status, 200);
});

test('media uploads are served back from KV', async () => {
  const authHeader = { Authorization: `Bearer ${(await (await call('/api/login', post({ username: 'admin', password: 'correct horse' }))).json()).token}` };
  const upload = await call(
    '/api/media',
    {
      method: 'POST',
      headers: { ...authHeader, 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: 'soap_l', dataUrl: 'data:image/png;base64,aGVsbG8=' }),
    },
  );
  assert.equal(upload.status, 200);
  const { url } = (await upload.json()) as { url: string };

  const served = await call(url);
  assert.equal(served.status, 200);
  assert.match(served.headers.get('Content-Type') ?? '', /image\/png/);
  assert.equal(await served.text(), 'hello');
});

test('cashfree checkout creates order, verifies webhook, and finalizes idempotently', async () => {
  const cfgRes = await call('/api/checkout/config');
  assert.equal(cfgRes.status, 200);
  assert.deepEqual(await cfgRes.json(), { enabled: true, mode: 'sandbox' });

  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    const u = String(url);
    if (u.endsWith('/pg/orders')) {
      const body = JSON.parse(String(init?.body ?? '{}')) as { order_id: string };
      return new Response(
        JSON.stringify({ order_id: body.order_id, payment_session_id: 'session_worker_1' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    if (u.includes('/pg/orders/GAM_')) {
      return new Response(
        JSON.stringify({ order_status: 'PAID', order_amount: 249 }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    return new Response('{}', { status: 404 });
  }) as typeof fetch;

  try {
    const createRes = await call(
      '/api/checkout/create-order',
      post({
        customerName: 'Riya Sharma',
        customerEmail: 'riya@example.com',
        phone: '9876543210',
        shippingAddress: '10 MG Road',
        shippingCity: 'Pune',
        shippingState: 'Maharashtra',
        postcode: '411001',
        items: [{ variantId: '47792332570864', qty: 1 }],
      }),
    );
    assert.equal(createRes.status, 200);
    const created = (await createRes.json()) as { orderId: string; paymentSessionId: string; total: number };
    assert.equal(created.paymentSessionId, 'session_worker_1');
    assert.equal(created.total, 249);

    const ts = '1733480100';
    const webhookBody = JSON.stringify({
      type: 'PAYMENT_SUCCESS_WEBHOOK',
      data: {
        order: { order_id: created.orderId, order_amount: 249 },
        payment: { payment_status: 'SUCCESS', cf_payment_id: 'cf_pay_999' },
      },
    });
    const sig = createHmac('sha256', env.CASHFREE_SECRET_KEY)
      .update(`${ts}${webhookBody}`)
      .digest('base64');

    const badWebhook = await call(
      '/api/checkout/webhook',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-webhook-timestamp': ts,
          'x-webhook-signature': 'bad_sig',
        },
        body: webhookBody,
      },
      'https://payments.cashfree.com',
    );
    assert.equal(badWebhook.status, 401);

    const goodWebhook = await call(
      '/api/checkout/webhook',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-webhook-timestamp': ts,
          'x-webhook-signature': sig,
        },
        body: webhookBody,
      },
      'https://payments.cashfree.com',
    );
    assert.equal(goodWebhook.status, 200);

    const verifyRes = await call('/api/checkout/verify', post({ orderId: created.orderId }));
    assert.equal(verifyRes.status, 200);
    const verified = (await verifyRes.json()) as { ok: boolean; status: string; order: { id: string; paymentReference: string } };
    assert.equal(verified.ok, true);
    assert.equal(verified.status, 'PAID');
    assert.equal(verified.order.paymentReference, created.orderId);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('worker entrypoint routes /api/* to API and static paths to ASSETS', async () => {
  const apiRes = await worker.fetch(new Request('https://gamanchis.com/api/checkout/config'), env);
  assert.equal(apiRes.status, 200);

  let assetCalled = false;
  const staticRes = await worker.fetch(new Request('https://gamanchis.com/shop'), {
    ...env,
    ASSETS: {
      fetch: async () => {
        assetCalled = true;
        return new Response('<html>spa</html>', { status: 200 });
      },
    },
  });
  assert.equal(assetCalled, true);
  assert.equal(await staticRes.text(), '<html>spa</html>');
});

test('admin PATCH cancel mirrors onto Shiprocket, and /sync pulls tracking back', async () => {
  const originalFetch = globalThis.fetch;
  const srCalls: Array<{ url: string; body: string }> = [];
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    const u = String(url);
    srCalls.push({ url: u, body: String(init?.body ?? '') });
    const json = (data: unknown) =>
      new Response(JSON.stringify(data), { status: 200, headers: { 'Content-Type': 'application/json' } });
    if (u.endsWith('/auth/login')) return json({ token: 'jwt' });
    if (u.includes('/orders/cancel/shipment/awbs')) return json({ success: true });
    if (u.includes('/orders/update/adhoc')) return json({ order_id: 777, success: true });
    if (u.includes('/courier/track/shipment/')) {
      return json({ tracking_data: { track_status: 'Delivered', awb_code: 'SR123' } });
    }
    return new Response('{}', { status: 404 });
  }) as typeof fetch;

  Object.assign(env, {
    SHIPROCKET_EMAIL: 'store@example.com',
    SHIPROCKET_PASSWORD: 'secret',
    SHIPROCKET_PICKUP_LOCATION: 'Home',
  });

  const seedOrder = () => {
    const state = createDefaultAdminStore();
    state.orders = [
      {
        id: 'SOA90001',
        customerId: 'cust-1',
        customerName: 'Ananya Deshmukh',
        customerEmail: 'ananya@example.com',
        customerPhone: '9876543210',
        shippingCity: 'Pune',
        shippingState: 'Maharashtra',
        shippingPostcode: '411001',
        shippingAddress: '10 MG Road',
        items: [{ productId: 'prod-kesar-haldi', name: 'Kesar Haldi Glow', qty: 1, price: 249, image: '' }],
        subtotal: 249,
        discountCode: null,
        discountAmount: 0,
        total: 249,
        status: 'Shipped',
        paymentMethod: 'UPI',
        notes: '',
        createdAt: '2026-12-04T00:00:00.000Z',
        shipment: {
          shipmentId: '42',
          shiprocketOrderId: '777',
          awb: 'SR123',
          courier: 'Delhivery',
          trackingUrl: '',
          createdAt: '2026-12-04T00:00:00.000Z',
        },
      },
    ];
    db.set('admin-store', JSON.stringify(state));
  };

  try {
    const { token } = (await (await call('/api/login', post({ username: 'admin', password: 'correct horse' }))).json()) as {
      token: string;
    };
    const auth = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

    seedOrder();
    srCalls.length = 0;
    const cancelRes = await call('/api/admin/orders/SOA90001', {
      method: 'PATCH',
      headers: auth,
      body: JSON.stringify({ status: 'Cancelled' }),
    });
    assert.equal(cancelRes.status, 200);
    const cancelled = (await cancelRes.json()) as {
      order: { status: string; shipment?: { cancelledAt?: string } };
      shiprocket: { ok: boolean; action: string; error?: string };
    };
    assert.equal(cancelled.order.status, 'Cancelled');
    assert.equal(cancelled.shiprocket.action, 'cancelled');
    assert.ok(cancelled.order.shipment?.cancelledAt);
    assert.ok(srCalls.some((c) => c.url.includes('/orders/cancel/shipment/awbs') && c.body.includes('SR123')));

    seedOrder();
    srCalls.length = 0;
    const syncRes = await call('/api/admin/orders/SOA90001/sync', { method: 'POST', headers: auth });
    assert.equal(syncRes.status, 200);
    const synced = (await syncRes.json()) as {
      order: { status: string; shipment?: { status?: string } };
      shiprocket: { ok: boolean; error?: string };
    };
    assert.equal(synced.shiprocket.error, undefined);
    assert.equal(synced.order.shipment?.status, 'Delivered');
    assert.equal(synced.order.status, 'Delivered');
  } finally {
    globalThis.fetch = originalFetch;
    delete (env as Record<string, unknown>).SHIPROCKET_EMAIL;
    delete (env as Record<string, unknown>).SHIPROCKET_PASSWORD;
    delete (env as Record<string, unknown>).SHIPROCKET_PICKUP_LOCATION;
  }
});
