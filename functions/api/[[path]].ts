import {
  createDefaultAdminStore,
  createOrder,
  normalizeAdminStore,
  parseAdminMediaUpload,
  updateOrderStatus,
  updateSettings,
  upsertCampaign,
  upsertCustomer,
  upsertDiscount,
  upsertProduct,
  upsertTicket,
} from '../../server/admin-store';
import { LoginLimiter, sameOrigin, signSession, verifyPassword, verifySession } from '../../server/auth';
import { RateLimiter } from '../../server/rate-limit';
import { mediaName, MIME_EXT, parseContent, parseUpload } from '../../server/content';
import {
  createCashfreeOrder,
  fetchCashfreeOrder,
  finalizePaidCheckout,
  parseCheckoutInput,
  quoteCheckout,
  resolveCashfreeMode,
  verifyCashfreeWebhookSignature,
  type CashfreeConfig,
  type PendingCheckout,
} from '../../server/cashfree';
import { verifyPostalCode } from '../../server/pincode';
import {
  createShipment,
  syncOrderChangeToShiprocket,
  syncOrderToShiprocket,
  type ShipInput,
  type ShiprocketConfig,
} from '../../server/shiprocket';
import {
  getShiprocketCollections,
  getShiprocketProducts,
  parseCatalogPagination,
} from '../../server/shiprocket-catalog';
import type { AdminOrder, AdminStoreState } from '../../src/lib/admin-types';
import { DEFAULT_CONTENT } from '../../src/lib/editable-content';

// Kept structural so this file type-checks without installing Cloudflare's worker types.
interface Database {
  prepare(query: string): {
    bind(...values: unknown[]): {
      first<T>(): Promise<T | null>;
      run(): Promise<unknown>;
    };
  };
}
interface MediaStore {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<unknown>;
}
export interface Env {
  DB: Database;
  MEDIA: MediaStore;
  ADMIN_USER?: string;
  ADMIN_PASSWORD_HASH?: string;
  SESSION_SECRET?: string;
  ALLOWED_ORIGINS?: string;
  SHIPROCKET_EMAIL?: string;
  SHIPROCKET_PASSWORD?: string;
  SHIPROCKET_PICKUP_LOCATION?: string;
  SHIPROCKET_CHANNEL?: string;
  CASHFREE_APP_ID?: string;
  CASHFREE_SECRET_KEY?: string;
  CASHFREE_ENV?: string;
}
interface PageContext {
  request: Request;
  env: Env;
}
interface Context {
  request: Request;
  env: Env;
  parts: string[];
  cors: Record<string, string> | null;
  ip: string;
}
type Mutation = {
  next?: AdminStoreState;
  error?: string;
  status?: number;
  extra?: Record<string, unknown>;
};

const limiter = new LoginLimiter();

// Per-IP request budgets (fixed window). Limits are generous for humans sharing
// one IP (home/office NAT) and tight only where a hit costs an external API call.
const apiLimiter = new RateLimiter(300, 60_000);
const createOrderLimiter = new RateLimiter(10, 60_000);
const quoteLimiter = new RateLimiter(30, 60_000);
const verifyLimiter = new RateLimiter(30, 60_000);
const catalogLimiter = new RateLimiter(120, 60_000);

const SMALL_BODY = 128_000;
const CONTENT_BODY = 1_000_000;
const MEDIA_BODY = 8_000_000;

const json = (data: unknown, status = 200, extraHeaders?: Record<string, string>): Response =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...extraHeaders },
  });

const CONTENT_KV_KEY = '__site_content__';

function getDefaultCache(): Cache | null {
  const store = (globalThis as { caches?: CacheStorage & { default?: Cache } }).caches;
  return store?.default ?? null;
}

const user = (env: Env) => env.ADMIN_USER ?? 'admin';

function shiprocketConfig(env: Env): Partial<ShiprocketConfig> {
  return {
    email: env.SHIPROCKET_EMAIL,
    password: env.SHIPROCKET_PASSWORD,
    pickupLocation: env.SHIPROCKET_PICKUP_LOCATION,
    channel: env.SHIPROCKET_CHANNEL,
  };
}

function cashfreeConfig(env: Env): CashfreeConfig | null {
  const appId = env.CASHFREE_APP_ID?.trim();
  const secretKey = env.CASHFREE_SECRET_KEY?.trim();
  if (!appId || !secretKey) return null;
  return { appId, secretKey, mode: resolveCashfreeMode(env.CASHFREE_ENV) };
}

const allowedOrigins = (env: Env): string[] =>
  (env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

function corsHeaders(request: Request, env: Env): Record<string, string> | null {
  const origin = request.headers.get('origin');
  if (!origin || !allowedOrigins(env).includes(origin)) return null;
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    Vary: 'Origin',
  };
}

function sameSite(request: Request, env: Env): boolean {
  const origin = request.headers.get('origin') ?? undefined;
  if (origin && allowedOrigins(env).includes(origin)) return true;
  return sameOrigin(origin, new URL(request.url).host, request.headers.get('x-forwarded-host') ?? undefined);
}

async function authorized(request: Request, env: Env): Promise<boolean> {
  if (!env.SESSION_SECRET) return false;
  const header = request.headers.get('authorization');
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null;
  return Boolean(token && (await verifySession(token, user(env), env.SESSION_SECRET)));
}

async function getJson(env: Env, key: string): Promise<unknown> {
  const row = await env.DB.prepare('SELECT value FROM store WHERE key = ?')
    .bind(key)
    .first<{ value: string }>();
  if (!row?.value) return null;
  try {
    return JSON.parse(row.value);
  } catch {
    return null;
  }
}

function putJson(env: Env, key: string, value: unknown): Promise<unknown> {
  return env.DB.prepare(
    'INSERT INTO store (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
  )
    .bind(key, JSON.stringify(value))
    .run();
}

// --- Compare-and-swap for the shared admin-store blob -------------------------
// The store is one JSON blob that every mutation read-modify-writes. Without
// CAS, N concurrent writes all read the same snapshot and the last write wins,
// silently dropping the rest (verified by scripts/loadtest.ts). CAS compares
// the exact previously-read value in SQL; on conflict the caller re-reads and
// re-applies. No schema change needed.
const CAS_UPDATE =
  'INSERT INTO store (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value WHERE store.value = ?';
const CAS_INSERT = 'INSERT INTO store (key, value) VALUES (?, ?) ON CONFLICT(key) DO NOTHING';

async function getStoreRaw(env: Env, key: string): Promise<string | null> {
  const row = await env.DB.prepare('SELECT value FROM store WHERE key = ?')
    .bind(key)
    .first<{ value: string }>();
  return row?.value ?? null;
}

function parseRaw(raw: string | null): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function putJsonCas(env: Env, key: string, expectedRaw: string | null, value: unknown): Promise<boolean> {
  const serialized = JSON.stringify(value);
  const result = (
    expectedRaw === null
      ? await env.DB.prepare(CAS_INSERT).bind(key, serialized).run()
      : await env.DB.prepare(CAS_UPDATE).bind(key, serialized, expectedRaw).run()
  ) as { meta?: { changes?: number } };
  // Fakes without meta are treated as success (real D1 always reports changes).
  return result?.meta?.changes === undefined || result.meta.changes > 0;
}

const retryDelay = (attempt: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, Math.min(200, attempt * 10 + Math.random() * 20)));

/** Reads a JSON body with a size cap; oversized bodies never reach JSON.parse. */
async function readJsonCapped(
  request: Request,
  maxBytes: number,
): Promise<{ value: unknown } | { tooLarge: true }> {
  const declared = Number(request.headers.get('content-length') ?? 0);
  if (declared > maxBytes) return { tooLarge: true };
  const text = await request.text().catch(() => '');
  if (text.length > maxBytes) return { tooLarge: true };
  try {
    return { value: JSON.parse(text) };
  } catch {
    return { value: null };
  }
}

const tooLargeResponse = (): Response => json({ error: 'Request body is too large.' }, 413);
const busyResponse = (): Response => json({ error: 'Store is busy right now. Please retry in a moment.' }, 503);

const buffer = (bytes: Uint8Array): ArrayBuffer => new Uint8Array(bytes).buffer as ArrayBuffer;

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
  return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
}

async function getMedia(env: Env, name: string): Promise<Response | null> {
  const encoded = await env.MEDIA.get(name);
  if (encoded === null) return null;
  const ext = name.split('.').pop() ?? '';
  const type = Object.entries(MIME_EXT).find(([, value]) => value === ext)?.[0] ?? 'application/octet-stream';
  return new Response(buffer(fromBase64(encoded)), {
    headers: { 'Content-Type': type, 'Cache-Control': 'public, max-age=3600' },
  });
}

async function login(ctx: Context): Promise<Response> {
  const { env, request, ip } = ctx;
  if (!env.SESSION_SECRET || !env.ADMIN_PASSWORD_HASH) {
    return json({ error: 'Admin is not configured on this deployment.' }, 503);
  }
  if (limiter.blocked(ip)) {
    return json({ error: 'Too many attempts. Try again in 15 minutes.' }, 429);
  }
  const parsed = await readJsonCapped(request, SMALL_BODY);
  if ('tooLarge' in parsed) return tooLargeResponse();
  const body = parsed.value as Record<string, unknown> | null;
  const username = body?.username;
  const password = body?.password;
  const valid =
    typeof username === 'string' &&
    typeof password === 'string' &&
    username === user(env) &&
    (await verifyPassword(password, env.ADMIN_PASSWORD_HASH));
  if (!valid) {
    limiter.fail(ip);
    return json({ error: 'Invalid username or password.' }, 401);
  }
  limiter.clear(ip);
  return json({ ok: true, token: await signSession(user(env), env.SESSION_SECRET) });
}

async function mutate(ctx: Context, apply: (state: AdminStoreState, body: unknown) => Mutation): Promise<Response> {
  if (!(await authorized(ctx.request, ctx.env))) return json({ error: 'Unauthorized' }, 401);
  if (!sameSite(ctx.request, ctx.env)) return json({ error: 'Cross-origin request rejected.' }, 403);
  const parsed = await readJsonCapped(ctx.request, SMALL_BODY);
  if ('tooLarge' in parsed) return tooLargeResponse();
  const body = parsed.value;
  // CAS loop: re-read fresh state and re-apply on every conflict so concurrent
  // writes merge instead of overwriting each other (see putJsonCas note).
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const raw = await getStoreRaw(ctx.env, 'admin-store');
    const state = normalizeAdminStore(parseRaw(raw));
    const result = apply(state, body);
    if (result.error) return json({ error: result.error }, result.status ?? 400);
    const next = result.next ?? state;
    if (await putJsonCas(ctx.env, 'admin-store', raw, next)) {
      return json({ state: next, ...result.extra });
    }
    await retryDelay(attempt);
  }
  return busyResponse();
}

/**
 * Finalizes a paid checkout exactly once under concurrency: CAS-loop the
 * finalize+persist, then (creator only) sync to Shiprocket and patch the
 * shipment back with a second CAS loop. Returns null if the store stayed busy.
 */
async function persistPaidCheckout(
  env: Env,
  pending: PendingCheckout,
  paymentId?: string,
): Promise<AdminOrder | null> {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const raw = await getStoreRaw(env, 'admin-store');
    const state = normalizeAdminStore(parseRaw(raw));
    const existing = state.orders.find((o) => o.paymentReference === pending.cfOrderId);
    if (existing) {
      pending.completedOrderId = existing.id;
      return existing;
    }
    const order = finalizePaidCheckout(state, pending, paymentId);
    if (await putJsonCas(env, 'admin-store', raw, state)) {
      await syncOrderToShiprocket(shiprocketConfig(env), order, pending);
      if (order.shipment || order.syncError) await patchOrderShipment(env, order);
      return order;
    }
    await retryDelay(attempt);
  }
  return null;
}

async function patchOrderShipment(env: Env, synced: AdminOrder): Promise<void> {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const raw = await getStoreRaw(env, 'admin-store');
    const state = normalizeAdminStore(parseRaw(raw));
    const order = state.orders.find((o) => o.id === synced.id);
    if (!order) return;
    order.shipment = synced.shipment;
    order.syncError = synced.syncError;
    if (synced.status === 'Shipped') order.status = 'Shipped';
    if (await putJsonCas(env, 'admin-store', raw, state)) return;
    await retryDelay(attempt);
  }
  console.error(`Failed to persist Shiprocket shipment for #${synced.id} after retries.`);
}

async function handleCheckout(ctx: Context): Promise<Response | null> {
  const { request, env, parts } = ctx;
  const [, second] = parts;
  const method = request.method;

  if (second === 'config' && method === 'GET') {
    const cfg = cashfreeConfig(env);
    return json({ enabled: Boolean(cfg), mode: cfg?.mode ?? resolveCashfreeMode(env.CASHFREE_ENV) });
  }

  if (second === 'quote' && method === 'POST') {
    if (!sameSite(request, env)) return json({ error: 'Cross-origin request rejected.' }, 403);
    const parsed = await readJsonCapped(request, SMALL_BODY);
    if ('tooLarge' in parsed) return tooLargeResponse();
    const body = parsed.value as Record<string, unknown> | null;
    const state = normalizeAdminStore(await getJson(env, 'admin-store'));
    const { quote, error } = quoteCheckout(state, body?.items, body?.discountCode);
    return quote ? json(quote) : json({ error: error ?? 'Invalid bag.' }, 400);
  }

  if (second === 'create-order' && method === 'POST') {
    if (!sameSite(request, env)) return json({ error: 'Cross-origin request rejected.' }, 403);
    const cfg = cashfreeConfig(env);
    if (!cfg) return json({ error: 'Online payments are not configured yet.' }, 503);
    const parsed = await readJsonCapped(request, SMALL_BODY);
    if ('tooLarge' in parsed) return tooLargeResponse();
    const state = normalizeAdminStore(await getJson(env, 'admin-store'));
    const { pending, error } = parseCheckoutInput(state, parsed.value);
    if (!pending) return json({ error: error ?? 'Invalid checkout details.' }, 400);
    const siteOrigin = request.headers.get('origin') ?? new URL(request.url).origin;
    // PIN check and Cashfree order creation are independent network calls; run them
    // concurrently instead of stacking India Post latency (~1.6-2.4s) ahead of Cashfree.
    const pinPromise = verifyPostalCode(pending);
    let created: Awaited<ReturnType<typeof createCashfreeOrder>>;
    try {
      created = await createCashfreeOrder(cfg, pending, siteOrigin);
    } catch (err) {
      await pinPromise.catch(() => null);
      return json({ error: err instanceof Error ? err.message : 'Cashfree request failed.' }, 502);
    }
    const pinError = await pinPromise;
    if (pinError) return json({ error: pinError }, 400);
    await putJson(env, `checkout:${pending.cfOrderId}`, pending);
    return json({
      orderId: created.cfOrderId,
      paymentSessionId: created.paymentSessionId,
      total: pending.total,
      mode: cfg.mode,
    });
  }

  if (second === 'verify' && method === 'POST') {
    if (!sameSite(request, env)) return json({ error: 'Cross-origin request rejected.' }, 403);
    const cfg = cashfreeConfig(env);
    if (!cfg) return json({ error: 'Online payments are not configured yet.' }, 503);
    const parsed = await readJsonCapped(request, SMALL_BODY);
    if ('tooLarge' in parsed) return tooLargeResponse();
    const body = parsed.value as Record<string, unknown> | null;
    const orderId = body?.orderId;
    if (typeof orderId !== 'string' || !/^GAM_[a-z0-9_]+$/i.test(orderId)) {
      return json({ error: 'Valid order ID is required.' }, 400);
    }
    const pending = (await getJson(env, `checkout:${orderId}`)) as PendingCheckout | null;
    if (!pending) return json({ error: 'Checkout session not found.' }, 404);
    const state = normalizeAdminStore(await getJson(env, 'admin-store'));
    const existing = state.orders.find((o) => o.paymentReference === orderId);
    if (existing) return json({ ok: true, status: 'PAID', order: existing });
    try {
      const cfOrder = await fetchCashfreeOrder(cfg, orderId);
      if (cfOrder.orderStatus === 'PAID' && cfOrder.orderAmount >= pending.total) {
        const order = await persistPaidCheckout(env, pending);
        if (!order) return busyResponse();
        await putJson(env, `checkout:${orderId}`, pending);
        return json({ ok: true, status: 'PAID', order });
      }
      return json({ ok: false, status: cfOrder.orderStatus });
    } catch (err) {
      return json({ error: err instanceof Error ? err.message : 'Cashfree verification failed.' }, 502);
    }
  }

  if (second === 'webhook' && method === 'POST') {
    const cfg = cashfreeConfig(env);
    if (!cfg) return json({ error: 'Cashfree is not configured.' }, 503);
    const timestamp = request.headers.get('x-webhook-timestamp') ?? '';
    const signature = request.headers.get('x-webhook-signature') ?? '';
    const rawBody = await request.text();
    if (rawBody.length > CONTENT_BODY) return json({ error: 'Webhook body is too large.' }, 413);
    const verified = await verifyCashfreeWebhookSignature(cfg.secretKey, timestamp, rawBody, signature);
    if (!verified) return json({ error: 'Invalid webhook signature.' }, 401);
    let payload: {
      data?: {
        order?: { order_id?: unknown; order_amount?: unknown };
        payment?: { payment_status?: unknown; cf_payment_id?: unknown };
      };
    } | null = null;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return json({ error: 'Invalid webhook payload.' }, 400);
    }
    const orderId = typeof payload?.data?.order?.order_id === 'string' ? payload.data.order.order_id : '';
    const paymentStatus = payload?.data?.payment?.payment_status;
    if (paymentStatus === 'SUCCESS' && orderId) {
      const pending = (await getJson(env, `checkout:${orderId}`)) as PendingCheckout | null;
      if (pending && Number(payload?.data?.order?.order_amount ?? 0) >= pending.total) {
        const paymentId = payload?.data?.payment?.cf_payment_id
          ? String(payload.data.payment.cf_payment_id)
          : undefined;
        const order = await persistPaidCheckout(env, pending, paymentId);
        // 503 (not silent ok) so Cashfree retries instead of the payment being lost.
        if (!order) return busyResponse();
        await putJson(env, `checkout:${orderId}`, pending);
      }
    }
    return json({ ok: true });
  }

  return null;
}

const publicJson = (data: unknown, status = 200): Response =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      // Catalog data changes rarely (admin edits); let edges/browsers cache briefly.
      'Cache-Control': 'public, max-age=60, stale-while-revalidate=300',
    },
  });

function resolveRequestOrigin(request: Request): string {
  const url = new URL(request.url);
  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
  if (forwardedHost) {
    return `${forwardedProto || url.protocol.replace(':', '')}://${forwardedHost}`;
  }
  return url.origin;
}

async function handleShiprocketCatalog(ctx: Context): Promise<Response | null> {
  const { request, env, parts } = ctx;
  if (request.method !== 'GET') return null;

  const [, second, third, fourth] = parts;
  const url = new URL(request.url);
  const { page, limit } = parseCatalogPagination(url.searchParams);
  const origin = resolveRequestOrigin(request);

  if (second === 'products' && !third) {
    const state = normalizeAdminStore(await getJson(env, 'admin-store'));
    const collectionId = url.searchParams.get('collection_id');
    return publicJson(getShiprocketProducts(state, origin, { page, limit, collectionId }));
  }

  if ((second === 'collection-products' || second === 'products-by-collection') && !third) {
    const collectionId = url.searchParams.get('collection_id')?.trim();
    if (!collectionId) {
      return publicJson({ error: 'collection_id query parameter is required.' }, 400);
    }
    const state = normalizeAdminStore(await getJson(env, 'admin-store'));
    return publicJson(getShiprocketProducts(state, origin, { page, limit, collectionId }));
  }

  if (second === 'collections' && !third) {
    const state = normalizeAdminStore(await getJson(env, 'admin-store'));
    return publicJson(getShiprocketCollections(state, origin, { page, limit }));
  }

  if (second === 'collections' && third && fourth === 'products') {
    const state = normalizeAdminStore(await getJson(env, 'admin-store'));
    return publicJson(getShiprocketProducts(state, origin, { page, limit, collectionId: third }));
  }

  return null;
}

async function route(ctx: Context): Promise<Response> {
  const { request, env, parts } = ctx;
  const method = request.method;
  const [head, second, id] = parts;

  // Liveness probe for external uptime monitors (scripts/monitor.mjs). ?deep=1 also pings D1.
  if (head === 'health' && method === 'GET') {
    if (new URL(request.url).searchParams.get('deep') !== '1') {
      return json({ status: 'ok', time: new Date().toISOString() });
    }
    try {
      await env.DB.prepare('SELECT value FROM store WHERE key = ?').bind('content').first();
      return json({ status: 'ok', db: 'ok', time: new Date().toISOString() });
    } catch {
      return json({ status: 'error', db: 'down', time: new Date().toISOString() }, 503);
    }
  }

  if (head === 'shiprocket') {
    const res = await handleShiprocketCatalog(ctx);
    if (res) return res;
  }

  if (head === 'checkout') {
    const res = await handleCheckout(ctx);
    if (res) return res;
  }

  if (head === 'login' && method === 'POST') return login(ctx);
  if (head === 'logout' && method === 'POST') return json({ ok: true });
  if (head === 'session' && method === 'GET') {
    return (await authorized(request, env))
      ? json({ ok: true, username: user(env) })
      : json({ error: 'Unauthorized' }, 401);
  }

  if (head === 'content') {
    const cache = getDefaultCache();
    const cacheKey = new Request(new URL('/api/content', request.url).toString(), { method: 'GET' });
    if (method === 'GET') {
      if (cache) {
        const cached = await cache.match(cacheKey);
        if (cached) return cached;
      }
      // Read from edge-replicated KV first to avoid ~290 ms cross-region D1 round trips.
      const kvRaw = await env.MEDIA.get(CONTENT_KV_KEY).catch(() => null);
      let payload: ReturnType<typeof parseContent> = null;
      if (kvRaw) {
        try {
          payload = parseContent(JSON.parse(kvRaw));
        } catch {
          payload = null;
        }
      }
      if (!payload) {
        payload = parseContent(await getJson(env, 'content')) ?? DEFAULT_CONTENT;
        await env.MEDIA.put(CONTENT_KV_KEY, JSON.stringify(payload)).catch(() => {});
      }
      const res = json(payload, 200, {
        'Cache-Control': 'public, max-age=300, stale-while-revalidate=3600',
      });
      if (cache) {
        await cache.put(cacheKey, res.clone());
      }
      return res;
    }
    if (method === 'PUT') {
      if (!(await authorized(request, env))) return json({ error: 'Unauthorized' }, 401);
      if (!sameSite(request, env)) return json({ error: 'Cross-origin request rejected.' }, 403);
      const parsed = await readJsonCapped(request, CONTENT_BODY);
      if ('tooLarge' in parsed) return tooLargeResponse();
      const content = parseContent(parsed.value);
      if (!content) return json({ error: 'Invalid content.' }, 400);
      await Promise.all([
        putJson(env, 'content', content),
        env.MEDIA.put(CONTENT_KV_KEY, JSON.stringify(content)),
      ]);
      if (cache) {
        await cache.delete(cacheKey);
      }
      return json(content, 200, { 'Cache-Control': 'no-store' });
    }
  }

  if (head === 'media' && second && method === 'GET') {
    if (!/^[a-z0-9_]+\.(?:jpg|png|webp|gif|avif)$/.test(second)) return new Response(null, { status: 400 });
    return (await getMedia(env, second)) ?? new Response(null, { status: 404 });
  }
  if (head === 'media' && method === 'POST') {
    if (!(await authorized(request, env))) return json({ error: 'Unauthorized' }, 401);
    if (!sameSite(request, env)) return json({ error: 'Cross-origin request rejected.' }, 403);
    const parsed = await readJsonCapped(request, MEDIA_BODY);
    if ('tooLarge' in parsed) return tooLargeResponse();
    const upload = parseUpload(parsed.value);
    if (!upload) return json({ error: 'Invalid image. Use a JPG, PNG, WebP, GIF or AVIF under 5 MB.' }, 400);
    const name = mediaName(upload.key, upload.ext);
    await env.MEDIA.put(name, toBase64(upload.bytes));
    return json({ url: `/api/media/${name}` });
  }
  if (head === 'admin' && second === 'media' && method === 'POST') {
    if (!(await authorized(request, env))) return json({ error: 'Unauthorized' }, 401);
    if (!sameSite(request, env)) return json({ error: 'Cross-origin request rejected.' }, 403);
    const parsed = await readJsonCapped(request, MEDIA_BODY);
    if ('tooLarge' in parsed) return tooLargeResponse();
    const upload = parseAdminMediaUpload(parsed.value);
    if (!upload) return json({ error: 'Invalid image. Use a JPG, PNG, WebP, GIF or AVIF under 5 MB.' }, 400);
    await env.MEDIA.put(upload.filename, toBase64(upload.bytes));
    return json({ url: `/api/media/${upload.filename}` });
  }

  if (head === 'admin' && second === 'state' && method === 'GET') {
    return (await authorized(request, env))
      ? json(normalizeAdminStore(await getJson(env, 'admin-store')))
      : json({ error: 'Unauthorized' }, 401);
  }

  if (head === 'admin' && method === 'POST' && second === 'products' && !id) {
    return mutate(ctx, (state, body) => {
      const product = upsertProduct(state, body);
      return product ? { extra: { product } } : { error: 'Invalid product details.' };
    });
  }
  if (head === 'admin' && method === 'PUT' && second === 'products' && id) {
    return mutate(ctx, (state, body) => {
      const product = upsertProduct(state, body, id);
      return product ? { extra: { product } } : { error: 'Invalid product details.' };
    });
  }
  if (head === 'admin' && method === 'DELETE' && second === 'products' && id) {
    return mutate(ctx, (state) => {
      state.products = state.products.filter((product) => product.id !== id);
      return {};
    });
  }

  if (head === 'admin' && second === 'orders' && id && parts[3] === 'ship' && method === 'POST') {
    if (!(await authorized(request, env))) return json({ error: 'Unauthorized' }, 401);
    if (!sameSite(request, env)) return json({ error: 'Cross-origin request rejected.' }, 403);
    if (!env.SHIPROCKET_EMAIL || !env.SHIPROCKET_PASSWORD || !env.SHIPROCKET_PICKUP_LOCATION) {
      return json({ error: 'Shiprocket is not configured.' }, 503);
    }
    const state = normalizeAdminStore(await getJson(env, 'admin-store'));
    const order = state.orders.find((entry) => entry.id === id);
    if (!order) return json({ error: 'Order not found.' }, 404);
    if (order.shipment) return json({ error: 'Shipment already created.', shipment: order.shipment }, 409);
    const body = (await request.json().catch(() => null)) as ShipInput | null;
    try {
      const shipBody = (body && typeof body === 'object' ? body : {}) as ShipInput;
      const shipment = await createShipment(shiprocketConfig(env) as ShiprocketConfig, order, shipBody);
      shipment.lastSyncedAt = new Date().toISOString();
      order.shipment = shipment;
      order.status = 'Shipped';
      // Persist the dispatch details createShipment validated, so later edits can sync back.
      if (typeof shipBody.postcode === 'string') order.shippingPostcode = shipBody.postcode.trim();
      if (typeof shipBody.state === 'string') order.shippingState = shipBody.state.trim();
      if (typeof shipBody.phone === 'string') order.customerPhone = shipBody.phone.trim();
      await putJson(env, 'admin-store', state);
      return json({ state, order, shipment });
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : 'Shiprocket request failed.' }, 502);
    }
  }

  if (head === 'admin' && second === 'orders' && id && parts[3] === 'sync' && method === 'POST') {
    if (!(await authorized(request, env))) return json({ error: 'Unauthorized' }, 401);
    if (!sameSite(request, env)) return json({ error: 'Cross-origin request rejected.' }, 403);
    const cfg = shiprocketConfig(env);
    if (!cfg.email || !cfg.password || !cfg.pickupLocation) {
      return json({ error: 'Shiprocket is not configured.' }, 503);
    }
    const state = normalizeAdminStore(await getJson(env, 'admin-store'));
    const order = state.orders.find((entry) => entry.id === id);
    if (!order) return json({ error: 'Order not found.' }, 404);
    const sync = await syncOrderChangeToShiprocket(cfg, order, { forceUpdate: true, refreshTracking: true });
    await putJson(env, 'admin-store', state);
    return json({ state, order, shiprocket: { ok: !sync.error, action: sync.action, ...(sync.error ? { error: sync.error } : {}) } });
  }

  if (head === 'admin' && second === 'orders') {
    if (method === 'POST' && !id) {
      return mutate(ctx, (state, body) => {
        const order = createOrder(state, body);
        return order ? { extra: { order } } : { error: 'Invalid order details.' };
      });
    }
    if (method === 'PATCH' && id) {
      if (!(await authorized(request, env))) return json({ error: 'Unauthorized' }, 401);
      if (!sameSite(request, env)) return json({ error: 'Cross-origin request rejected.' }, 403);
      const state = normalizeAdminStore(await getJson(env, 'admin-store'));
      const existing = state.orders.find((entry) => entry.id === id);
      if (!existing) return json({ error: 'Order not found.' }, 404);
      const prev = { ...existing };
      const body = await request.json().catch(() => null);
      const order = updateOrderStatus(state, id, body);
      if (!order) return json({ error: 'Order not found.' }, 404);
      // Mirror the admin change (cancel / ship / address edit) onto Shiprocket automatically.
      const sync = await syncOrderChangeToShiprocket(shiprocketConfig(env), order, { prev });
      await putJson(env, 'admin-store', state);
      return json({ state, order, shiprocket: { ok: !sync.error, action: sync.action, ...(sync.error ? { error: sync.error } : {}) } });
    }
  }

  const collections = {
    customers: { add: upsertCustomer, error: 'Valid name and email are required.' },
    discounts: { add: upsertDiscount, error: 'Invalid discount code or value.' },
    campaigns: { add: upsertCampaign, error: 'Campaign title is required.' },
  } as const;
  if (head === 'admin' && second && second in collections) {
    const collection = collections[second as keyof typeof collections];
    if (method === 'POST' && !id) {
      return mutate(ctx, (state, body) => {
        const item = collection.add(state, body);
        return item ? { extra: { [second.slice(0, -1)]: item } } : { error: collection.error };
      });
    }
    if (method === 'PUT' && id) {
      return mutate(ctx, (state, body) => {
        const item = collection.add(state, body, id);
        return item ? { extra: { [second.slice(0, -1)]: item } } : { error: collection.error };
      });
    }
    if (method === 'DELETE' && id) {
      return mutate(ctx, (state) => {
        const store = state as unknown as Record<string, { id: string }[]>;
        store[second] = store[second].filter((item) => item.id !== id);
        return {};
      });
    }
  }

  if (head === 'admin' && second === 'tickets') {
    if (method === 'POST' && !id) {
      return mutate(ctx, (state, body) => {
        const ticket = upsertTicket(state, body);
        return ticket ? { extra: { ticket } } : { error: 'Customer, subject, and message are required.' };
      });
    }
    if (method === 'PATCH' && id) {
      return mutate(ctx, (state, body) => {
        const ticket = upsertTicket(state, body, id);
        return ticket ? { extra: { ticket } } : { error: 'Ticket not found.', status: 404 };
      });
    }
  }

  if (head === 'admin' && second === 'notifications' && id === 'read' && method === 'PATCH') {
    return mutate(ctx, (state, body) => {
      const targetId = (body as Record<string, unknown> | null)?.id;
      const target = typeof targetId === 'string' ? targetId : null;
      state.notifications = state.notifications.map((note) =>
        target === null || note.id === target ? { ...note, read: true } : note,
      );
      return {};
    });
  }

  if (head === 'admin' && second === 'settings' && method === 'PUT') {
    return mutate(ctx, (state, body) => ({ extra: { settings: updateSettings(state, body) } }));
  }

  if (head === 'admin' && second === 'reset' && method === 'POST') {
    return mutate(ctx, () => ({ next: createDefaultAdminStore() }));
  }

  return json({ error: 'Not found.' }, 404);
}

function rateLimitBlock(parts: string[], ip: string): number | null {
  if (parts[0] === 'health') return null;
  const general = apiLimiter.hit(ip);
  if (general !== null) return general;
  const [head, second] = parts;
  if (head === 'checkout' && second === 'create-order') return createOrderLimiter.hit(ip);
  if (head === 'checkout' && second === 'quote') return quoteLimiter.hit(ip);
  if (head === 'checkout' && second === 'verify') return verifyLimiter.hit(ip);
  if (head === 'shiprocket') return catalogLimiter.hit(ip);
  // Webhook is deliberately unbucketed: it is signature-verified and Cashfree
  // retries arrive from shared IPs — limiting it could drop real payments.
  return null;
}

export async function onRequest(context: PageContext): Promise<Response> {
  const { request, env } = context;
  const parts = new URL(request.url).pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean);
  const cors = corsHeaders(request, env);
  if (request.method === 'OPTIONS' && cors) return new Response(null, { status: 204, headers: cors });
  const ip = request.headers.get('cf-connecting-ip') ?? request.headers.get('x-forwarded-for') ?? 'unknown';
  let response: Response;
  try {
    const blockedMs = rateLimitBlock(parts, ip);
    response =
      blockedMs !== null
        ? json({ error: 'Too many requests. Please slow down and try again shortly.' }, 429, {
            'Retry-After': String(Math.max(1, Math.ceil(blockedMs / 1000))),
          })
        : await route({ request, env, parts, cors, ip });
  } catch (error) {
    console.error(error);
    response = json({ error: 'Server error.' }, 500);
  }
  if (cors) for (const [name, value] of Object.entries(cors)) response.headers.set(name, value);
  return response;
}
