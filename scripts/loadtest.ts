// Load test: simulates 100 people signing up/checking out at the same second,
// plus a single-IP bot flood, against the Worker API with a fake D1/KV.
// Never touches production: all external calls (Cashfree, India Post) are stubbed.
// Run: bun scripts/loadtest.ts   (exit 1 if any scenario fails its post-fix expectation)
import { createHmac } from 'node:crypto';
import { hashPassword } from '../server/auth';
import { createDefaultAdminStore } from '../server/admin-store';
import { onRequest } from '../functions/api/[[path]]';

const db = new Map<string, string>();
const media = new Map<string, string>();

// Fake D1 that understands both the plain upsert and the compare-and-swap upsert.
// Latency mimics real D1 network round-trips (a few ms per query) — without it the
// read-modify-write race is hidden because everything resolves in one microtask.
const dbLatency = () => new Promise((r) => setTimeout(r, 1 + Math.random() * 4));
const env = {
  DB: {
    prepare: (sql: string) => ({
      bind: (...values: unknown[]) => ({
        first: async <T>() => {
          await dbLatency();
          const value = db.get(values[0] as string);
          return (value ? { value } : null) as T | null;
        },
        run: async () => {
          await dbLatency();
          const key = values[0] as string;
          if (sql.includes('store.value = ?')) {
            const [, newValue, expected] = values as [string, string, string];
            const current = db.get(key);
            if (current === undefined || current === expected) {
              db.set(key, newValue);
              return { success: true, meta: { changes: 1 } };
            }
            return { success: true, meta: { changes: 0 } };
          }
          if (sql.includes('DO NOTHING')) {
            if (db.has(key)) return { success: true, meta: { changes: 0 } };
            db.set(key, values[1] as string);
            return { success: true, meta: { changes: 1 } };
          }
          db.set(key, values[1] as string);
          return { success: true, meta: { changes: 1 } };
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
  SESSION_SECRET: 'loadtest-secret',
  ALLOWED_ORIGINS: 'https://gamanchis.com',
  CASHFREE_APP_ID: 'cf_test_app',
  CASHFREE_SECRET_KEY: 'cf_test_secret',
  CASHFREE_ENV: 'sandbox',
};

db.set('admin-store', JSON.stringify(createDefaultAdminStore()));

// Stub Cashfree + India Post so nothing leaves this machine.
globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
  const u = String(url);
  const json = (data: unknown) =>
    new Response(JSON.stringify(data), { status: 200, headers: { 'Content-Type': 'application/json' } });
  if (u.includes('postal') || u.includes('postalpincode')) {
    return json([
      {
        Status: 'Success',
        PostOffice: [{ Name: 'Pune', District: 'Pune', State: 'Maharashtra' }],
      },
    ]);
  }
  if (u.endsWith('/pg/orders')) {
    const body = JSON.parse(String(init?.body ?? '{}')) as { order_id: string };
    return json({ order_id: body.order_id, payment_session_id: 'session_load_1' });
  }
  if (u.includes('/pg/orders/GAM_')) {
    return json({ order_status: 'PAID', order_amount: 99999 });
  }
  return new Response('{}', { status: 404 });
}) as typeof fetch;

const call = (path: string, ip: string, init: RequestInit = {}) =>
  onRequest({
    request: new Request(`https://gamanchis.com${path}`, {
      ...init,
      headers: { origin: 'https://gamanchis.com', 'cf-connecting-ip': ip, ...(init.headers ?? {}) },
    }),
    env,
  });

const post = (body: unknown, headers: Record<string, string> = {}): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...headers },
  body: JSON.stringify(body),
});

const checkoutBody = (i: number) => ({
  customerName: 'Riya Sharma',
  customerEmail: `user${i}@example.com`,
  phone: '9876543210',
  shippingAddress: '10 MG Road',
  shippingCity: 'Pune',
  shippingState: 'Maharashtra',
  postcode: '411001',
  items: [{ variantId: '47792332570864', qty: 1 }],
});

const results: Array<{ name: string; pass: boolean; detail: string }> = [];
const report = (name: string, pass: boolean, detail: string) => {
  results.push({ name, pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}\n      ${detail}`);
};
const timed = async <T>(fn: () => Promise<T>): Promise<{ out: T; ms: number }> => {
  const start = performance.now();
  const out = await fn();
  return { out, ms: Math.round(performance.now() - start) };
};

const ip = (i: number) => `203.0.113.${(i % 250) + 1}`;

// --- A: 100 simultaneous sign-ups (checkout create-order, distinct IPs) ---
{
  const { out, ms } = await timed(() =>
    Promise.all(
      Array.from({ length: 100 }, async (_, i) => {
        const res = await call('/api/checkout/create-order', ip(i), post(checkoutBody(i)));
        const body = (await res.json().catch(() => ({}))) as { orderId?: string };
        return { status: res.status, orderId: body.orderId };
      }),
    ),
  );
  const ok = out.filter((r) => r.status === 200);
  const unique = new Set(ok.map((r) => r.orderId).filter(Boolean));
  report(
    'A: 100 simultaneous sign-ups (create-order)',
    ok.length === 100 && unique.size === 100,
    `${ok.length}/100 succeeded, ${unique.size} unique order IDs, ${ms}ms total`,
  );
}

// --- B: 100 simultaneous support tickets (shared-store writes) ---
{
  const login = await call('/api/login', ip(250), post({ username: 'admin', password: 'correct horse' }));
  const { token } = (await login.json()) as { token: string };
  const auth = { Authorization: `Bearer ${token}` };
  const { out, ms } = await timed(() =>
    Promise.all(
      Array.from({ length: 100 }, async (_, i) => {
        const res = await call(
          '/api/admin/tickets',
          ip(i),
          post(
            {
              customerName: 'Load Test',
              customerEmail: 'load@example.com',
              subject: `loadtest-${i}`,
              message: 'Please help with my soap order.',
            },
            auth,
          ),
        );
        return res.status;
      }),
    ),
  );
  const okCount = out.filter((s) => s === 200).length;
  const stateRes = await call('/api/admin/state', ip(251), { headers: auth });
  const state = (await stateRes.json()) as { tickets: Array<{ id: string; subject: string }> };
  const mine = state.tickets.filter((t) => t.subject.startsWith('loadtest-'));
  const uniqueIds = new Set(mine.map((t) => t.id));
  report(
    'B: 100 simultaneous ticket writes (no lost updates)',
    mine.length === 100 && uniqueIds.size === 100,
    `${okCount}/100 responded 200, ${mine.length}/100 tickets actually stored, ${uniqueIds.size} unique IDs, ${ms}ms total`,
  );
}

// --- C: 20 paid orders finalize at the same second (webhooks) ---
{
  const created: string[] = [];
  for (let i = 0; i < 20; i += 1) {
    const res = await call('/api/checkout/create-order', ip(100 + i), post(checkoutBody(1000 + i)));
    const body = (await res.json()) as { orderId: string };
    created.push(body.orderId);
  }
  const ts = '1733480100';
  const { out, ms } = await timed(() =>
    Promise.all(
      created.map(async (orderId, i) => {
        const body = JSON.stringify({
          type: 'PAYMENT_SUCCESS_WEBHOOK',
          data: {
            order: { order_id: orderId, order_amount: 249 },
            payment: { payment_status: 'SUCCESS', cf_payment_id: `cf_load_${i}` },
          },
        });
        const sig = createHmac('sha256', env.CASHFREE_SECRET_KEY).update(`${ts}${body}`).digest('base64');
        const res = await call(
          '/api/checkout/webhook',
          `198.51.100.${i + 1}`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-webhook-timestamp': ts,
              'x-webhook-signature': sig,
            },
            body,
          },
          // webhooks come from Cashfree, not our origin allow-list
        );
        return res.status;
      }),
    ),
  );
  const login = await call('/api/login', ip(252), post({ username: 'admin', password: 'correct horse' }));
  const { token } = (await login.json()) as { token: string };
  const stateRes = await call('/api/admin/state', ip(253), { headers: { Authorization: `Bearer ${token}` } });
  const state = (await stateRes.json()) as { orders: Array<{ paymentReference?: string }> };
  const recorded = state.orders.filter((o) => created.includes(o.paymentReference ?? '')).length;
  const okCount = out.filter((s) => s === 200).length;
  report(
    'C: 20 concurrent paid-order finalizes (webhooks)',
    recorded === 20,
    `${okCount}/20 webhooks responded 200, ${recorded}/20 orders actually recorded, ${ms}ms total`,
  );
}

// --- D: one bot floods /api/checkout/quote ---
{
  const botIp = '203.0.113.200';
  const { out, ms } = await timed(() =>
    Promise.all(
      Array.from({ length: 60 }, async () => {
        const res = await call(
          '/api/checkout/quote',
          botIp,
          post({ items: [{ variantId: '47792332570864', qty: 1 }] }),
        );
        return res.status;
      }),
    ),
  );
  const limited = out.filter((s) => s === 429).length;
  const okCount = out.filter((s) => s === 200).length;
  report(
    'D: single-IP bot flood gets rate-limited (quote)',
    limited > 0,
    `${limited}/60 requests rejected with 429, ${okCount} let through, ${ms}ms total`,
  );
}

// --- E: malformed session token must not 500 ---
{
  const res = await call('/api/session', ip(9), { headers: { Authorization: 'Bearer !!!.@@@' } });
  report(
    'E: malformed Bearer token rejected cleanly',
    res.status === 401,
    `GET /api/session with garbage token -> HTTP ${res.status} (want 401)`,
  );
}

// --- F: oversized body must be rejected, not processed ---
{
  const res = await call(
    '/api/checkout/create-order',
    ip(10),
    post({ ...checkoutBody(9999), notes: 'x'.repeat(300_000) }),
  );
  report(
    'F: oversized request body rejected',
    res.status === 413,
    `300KB notes field -> HTTP ${res.status} (want 413)`,
  );
}

const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} scenarios pass${failed.length ? ` — failing: ${failed.map((f) => f.name).join('; ')}` : ''}`);
process.exit(failed.length ? 1 : 0);
