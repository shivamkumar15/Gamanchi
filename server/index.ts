import { randomBytes } from 'node:crypto';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type Request, type Response, type NextFunction } from 'express';

dotenv.config({ path: '.env.local' });
dotenv.config();
import {
  hashPassword,
  LoginLimiter,
  sameOrigin,
  signSession,
  verifyPassword,
  verifySession,
} from './auth';
import { mediaName, parseContent, parseUpload } from './content';
import {
  createCashfreeOrder,
  fetchCashfreeOrder,
  finalizePaidCheckout,
  parseCheckoutInput,
  quoteCheckout,
  resolveCashfreeMode,
  verifyCashfreeWebhookSignature,
  type CashfreeConfig,
} from './cashfree';
import { verifyPostalCode } from './pincode';
import {
  createShipment,
  syncOrderChangeToShiprocket,
  syncOrderToShiprocket,
  type ShipInput,
  type ShiprocketConfig,
} from './shiprocket';
import {
  getShiprocketCollections,
  getShiprocketProducts,
  parseCatalogPagination,
} from './shiprocket-catalog';
import { RateLimiter } from './rate-limit';
import {
  loadAdminStore,
  loadCheckout,
  loadContent,
  MEDIA_DIR,
  saveAdminMedia,
  saveAdminStore,
  saveCheckout,
  saveContent,
  saveMedia,
  withStoreLock,
} from './node-store';
import {
  createDefaultAdminStore,
  createOrder,
  parseAdminMediaUpload,
  updateOrderStatus,
  updateSettings,
  upsertCampaign,
  upsertCustomer,
  upsertDiscount,
  upsertProduct,
  upsertTicket,
} from './admin-store';

const isProd = process.env.NODE_ENV === 'production';
// Comma-separated origins allowed to call this API cross-site (e.g. the GitHub Pages storefront).
const allowedOrigins = (process.env.ALLOWED_ORIGINS ?? '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
const adminUser = process.env.ADMIN_USER ?? 'admin';
let passwordHash = process.env.ADMIN_PASSWORD_HASH;
if (!passwordHash && process.env.ADMIN_PASSWORD) {
  passwordHash = await hashPassword(process.env.ADMIN_PASSWORD);
}
if (!passwordHash) {
  const generated = randomBytes(12).toString('base64url');
  passwordHash = await hashPassword(generated);
  console.log(`\n  No admin password configured. Generated one:\n\n  ${generated}\n`);
  console.log('  Set ADMIN_PASSWORD_HASH to choose your own (see README).\n');
}
const secret = process.env.SESSION_SECRET ?? randomBytes(32).toString('hex');
if (!process.env.SESSION_SECRET) {
  console.warn('  SESSION_SECRET is not set; sessions reset on restart.');
}
const port = Number(process.env.PORT ?? (isProd ? 3000 : 3001));
const limiter = new LoginLimiter();

const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => {
  const origin = req.get('origin');
  if (origin && allowedOrigins.includes(origin)) {
    res.set('Access-Control-Allow-Origin', origin);
    res.set('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.set('Vary', 'Origin');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
  }
  next();
});
app.use(
  express.json({
    limit: '12mb',
    verify: (req, _res, buf) => {
      (req as Request & { rawBody?: string }).rawBody = buf.toString('utf8');
    },
  }),
);

// Per-IP request budgets, mirroring the Cloudflare Worker (same limits).
const apiLimiter = new RateLimiter(300, 60_000);
const createOrderLimiter = new RateLimiter(10, 60_000);
const quoteLimiter = new RateLimiter(30, 60_000);
const verifyLimiter = new RateLimiter(30, 60_000);
const catalogLimiter = new RateLimiter(120, 60_000);
app.use('/api', (req, res, next) => {
  if (req.path === '/health') return next();
  const ip = req.ip ?? 'unknown';
  let blocked = apiLimiter.hit(ip);
  if (blocked === null && req.method === 'POST' && req.path === '/checkout/create-order') {
    blocked = createOrderLimiter.hit(ip);
  } else if (blocked === null && req.method === 'POST' && req.path === '/checkout/quote') {
    blocked = quoteLimiter.hit(ip);
  } else if (blocked === null && req.method === 'POST' && req.path === '/checkout/verify') {
    blocked = verifyLimiter.hit(ip);
  } else if (blocked === null && req.method === 'GET' && req.path.startsWith('/shiprocket')) {
    blocked = catalogLimiter.hit(ip);
  }
  if (blocked !== null) {
    res.set('Retry-After', String(Math.max(1, Math.ceil(blocked / 1000))));
    res.status(429).json({ error: 'Too many requests. Please slow down and try again shortly.' });
    return;
  }
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

function isSameOrigin(req: Request): boolean {
  const origin = req.get('origin');
  if (origin && allowedOrigins.includes(origin)) return true;
  return sameOrigin(origin, req.get('host'), req.get('x-forwarded-host'));
}

async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const auth = req.get('authorization');
  const token = auth?.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token || !(await verifySession(token, adminUser, secret))) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  next();
}

app.post('/api/login', async (req, res) => {
  const ip = req.ip ?? 'unknown';
  const { username, password } = (req.body ?? {}) as Record<string, unknown>;
  if (limiter.blocked(ip)) {
    res.status(429).json({ error: 'Too many attempts. Try again in 15 minutes.' });
    return;
  }
  if (
    typeof username !== 'string' ||
    typeof password !== 'string' ||
    username !== adminUser ||
    !(await verifyPassword(password, passwordHash!))
  ) {
    limiter.fail(ip);
    res.status(401).json({ error: 'Invalid username or password.' });
    return;
  }
  limiter.clear(ip);
  // Bearer token instead of a cookie: the storefront calls this API from another origin.
  res.json({ ok: true, token: await signSession(adminUser, secret) });
});

app.post('/api/logout', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/session', requireAuth, (_req, res) => {
  res.json({ ok: true, username: adminUser });
});

app.get('/api/content', (_req, res) => {
  res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
  res.json(loadContent());
});

app.put('/api/content', requireAuth, (req, res) => {
  if (!isSameOrigin(req)) {
    res.status(403).json({ error: 'Cross-origin request rejected.' });
    return;
  }
  const content = parseContent(req.body);
  if (!content) {
    res.status(400).json({ error: 'Invalid content.' });
    return;
  }
  saveContent(content);
  res.json(content);
});

app.get('/api/media/:file', (req, res) => {
  const file = req.params.file;
  if (!/^[a-z0-9_]+\.(?:jpg|png|webp|gif|avif)$/.test(file)) {
    res.status(400).end();
    return;
  }
  res.set('Cache-Control', 'public, max-age=3600');
  res.sendFile(path.join(MEDIA_DIR, file), (error) => {
    if (error && !res.headersSent) res.status(404).end();
  });
});

app.post('/api/media', requireAuth, (req, res) => {
  if (!isSameOrigin(req)) {
    res.status(403).json({ error: 'Cross-origin request rejected.' });
    return;
  }
  const upload = parseUpload(req.body);
  if (!upload) {
    res.status(400).json({ error: 'Invalid image. Use a JPG, PNG, WebP, GIF or AVIF under 5 MB.' });
    return;
  }
  const name = mediaName(upload.key, upload.ext);
  saveMedia(name, upload.bytes);
  res.json({ url: `/api/media/${name}` });
});

app.post('/api/admin/media', requireAuth, (req, res) => {
  if (!isSameOrigin(req)) {
    res.status(403).json({ error: 'Cross-origin request rejected.' });
    return;
  }
  const upload = parseAdminMediaUpload(req.body);
  if (!upload) {
    res.status(400).json({ error: 'Invalid image. Use a JPG, PNG, WebP, GIF or AVIF under 5 MB.' });
    return;
  }
  saveAdminMedia(upload.filename, upload.bytes);
  res.json({ url: `/api/media/${upload.filename}` });
});

function requireSameOrigin(req: Request, res: Response): boolean {
  if (!isSameOrigin(req)) {
    res.status(403).json({ error: 'Cross-origin request rejected.' });
    return false;
  }
  return true;
}

app.get('/api/admin/state', requireAuth, (_req, res) => {
  res.json(loadAdminStore());
});

app.post('/api/admin/products', requireAuth, (req, res) => {
  if (!requireSameOrigin(req, res)) return;
  const state = loadAdminStore();
  const product = upsertProduct(state, req.body);
  if (!product) {
    res.status(400).json({ error: 'Invalid product details.' });
    return;
  }
  saveAdminStore(state);
  res.json({ state, product });
});

app.put('/api/admin/products/:id', requireAuth, (req, res) => {
  if (!requireSameOrigin(req, res)) return;
  const state = loadAdminStore();
  const product = upsertProduct(state, req.body, req.params.id);
  if (!product) {
    res.status(400).json({ error: 'Invalid product details.' });
    return;
  }
  saveAdminStore(state);
  res.json({ state, product });
});

app.delete('/api/admin/products/:id', requireAuth, (req, res) => {
  if (!requireSameOrigin(req, res)) return;
  const state = loadAdminStore();
  state.products = state.products.filter((p) => p.id !== req.params.id);
  saveAdminStore(state);
  res.json({ state });
});

app.post('/api/admin/orders', requireAuth, (req, res) => {
  if (!requireSameOrigin(req, res)) return;
  const state = loadAdminStore();
  const order = createOrder(state, req.body);
  if (!order) {
    res.status(400).json({ error: 'Invalid order details.' });
    return;
  }
  saveAdminStore(state);
  res.json({ state, order });
});

app.post('/api/admin/orders/:id/ship', requireAuth, async (req, res) => {
  if (!requireSameOrigin(req, res)) return;
  if (
    !process.env.SHIPROCKET_EMAIL ||
    !process.env.SHIPROCKET_PASSWORD ||
    !process.env.SHIPROCKET_PICKUP_LOCATION
  ) {
    res.status(503).json({ error: 'Shiprocket is not configured.' });
    return;
  }
  await withStoreLock(async () => {
    const state = loadAdminStore();
    const order = state.orders.find((entry) => entry.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (order.shipment) {
      res.status(409).json({ error: 'Shipment already created.', shipment: order.shipment });
      return;
    }
    try {
      const body = (req.body ?? {}) as ShipInput;
      const shipment = await createShipment(shiprocketConfig() as ShiprocketConfig, order, body);
      shipment.lastSyncedAt = new Date().toISOString();
      order.shipment = shipment;
      order.status = 'Shipped';
      // Persist the dispatch details createShipment validated, so later edits can sync back.
      if (typeof body.postcode === 'string') order.shippingPostcode = body.postcode.trim();
      if (typeof body.state === 'string') order.shippingState = body.state.trim();
      if (typeof body.phone === 'string') order.customerPhone = body.phone.trim();
      saveAdminStore(state);
      res.json({ state, order, shipment });
    } catch (error) {
      res.status(502).json({ error: error instanceof Error ? error.message : 'Shiprocket request failed.' });
    }
  });
});

app.post('/api/admin/orders/:id/sync', requireAuth, async (req, res) => {
  if (!requireSameOrigin(req, res)) return;
  const cfg = shiprocketConfig();
  if (!cfg.email || !cfg.password || !cfg.pickupLocation) {
    res.status(503).json({ error: 'Shiprocket is not configured.' });
    return;
  }
  await withStoreLock(async () => {
    const state = loadAdminStore();
    const order = state.orders.find((entry) => entry.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const sync = await syncOrderChangeToShiprocket(cfg, order, { forceUpdate: true, refreshTracking: true });
    saveAdminStore(state);
    res.json({ state, order, shiprocket: { ok: !sync.error, action: sync.action, ...(sync.error ? { error: sync.error } : {}) } });
  });
});

app.patch('/api/admin/orders/:id', requireAuth, async (req, res) => {
  if (!requireSameOrigin(req, res)) return;
  await withStoreLock(async () => {
    const state = loadAdminStore();
    const existing = state.orders.find((entry) => entry.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const prev = { ...existing };
    const order = updateOrderStatus(state, req.params.id, req.body);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    // Mirror the admin change (cancel / ship / address edit) onto Shiprocket automatically.
    const sync = await syncOrderChangeToShiprocket(shiprocketConfig(), order, { prev });
    saveAdminStore(state);
    res.json({ state, order, shiprocket: { ok: !sync.error, action: sync.action, ...(sync.error ? { error: sync.error } : {}) } });
  });
});

app.post('/api/admin/customers', requireAuth, (req, res) => {
  if (!requireSameOrigin(req, res)) return;
  const state = loadAdminStore();
  const customer = upsertCustomer(state, req.body);
  if (!customer) {
    res.status(400).json({ error: 'Valid name and email are required.' });
    return;
  }
  saveAdminStore(state);
  res.json({ state, customer });
});

app.put('/api/admin/customers/:id', requireAuth, (req, res) => {
  if (!requireSameOrigin(req, res)) return;
  const state = loadAdminStore();
  const customer = upsertCustomer(state, req.body, req.params.id);
  if (!customer) {
    res.status(400).json({ error: 'Valid name and email are required.' });
    return;
  }
  saveAdminStore(state);
  res.json({ state, customer });
});

app.delete('/api/admin/customers/:id', requireAuth, (req, res) => {
  if (!requireSameOrigin(req, res)) return;
  const state = loadAdminStore();
  state.customers = state.customers.filter((c) => c.id !== req.params.id);
  saveAdminStore(state);
  res.json({ state });
});

app.post('/api/admin/discounts', requireAuth, (req, res) => {
  if (!requireSameOrigin(req, res)) return;
  const state = loadAdminStore();
  const discount = upsertDiscount(state, req.body);
  if (!discount) {
    res.status(400).json({ error: 'Invalid discount code or value.' });
    return;
  }
  saveAdminStore(state);
  res.json({ state, discount });
});

app.put('/api/admin/discounts/:id', requireAuth, (req, res) => {
  if (!requireSameOrigin(req, res)) return;
  const state = loadAdminStore();
  const discount = upsertDiscount(state, req.body, req.params.id);
  if (!discount) {
    res.status(400).json({ error: 'Invalid discount code or value.' });
    return;
  }
  saveAdminStore(state);
  res.json({ state, discount });
});

app.delete('/api/admin/discounts/:id', requireAuth, (req, res) => {
  if (!requireSameOrigin(req, res)) return;
  const state = loadAdminStore();
  state.discounts = state.discounts.filter((d) => d.id !== req.params.id);
  saveAdminStore(state);
  res.json({ state });
});

app.post('/api/admin/campaigns', requireAuth, (req, res) => {
  if (!requireSameOrigin(req, res)) return;
  const state = loadAdminStore();
  const campaign = upsertCampaign(state, req.body);
  if (!campaign) {
    res.status(400).json({ error: 'Campaign title is required.' });
    return;
  }
  saveAdminStore(state);
  res.json({ state, campaign });
});

app.put('/api/admin/campaigns/:id', requireAuth, (req, res) => {
  if (!requireSameOrigin(req, res)) return;
  const state = loadAdminStore();
  const campaign = upsertCampaign(state, req.body, req.params.id);
  if (!campaign) {
    res.status(400).json({ error: 'Campaign title is required.' });
    return;
  }
  saveAdminStore(state);
  res.json({ state, campaign });
});

app.delete('/api/admin/campaigns/:id', requireAuth, (req, res) => {
  if (!requireSameOrigin(req, res)) return;
  const state = loadAdminStore();
  state.campaigns = state.campaigns.filter((c) => c.id !== req.params.id);
  saveAdminStore(state);
  res.json({ state });
});

app.post('/api/admin/tickets', requireAuth, (req, res) => {
  if (!requireSameOrigin(req, res)) return;
  const state = loadAdminStore();
  const ticket = upsertTicket(state, req.body);
  if (!ticket) {
    res.status(400).json({ error: 'Customer, subject, and message are required.' });
    return;
  }
  saveAdminStore(state);
  res.json({ state, ticket });
});

app.patch('/api/admin/tickets/:id', requireAuth, (req, res) => {
  if (!requireSameOrigin(req, res)) return;
  const state = loadAdminStore();
  const ticket = upsertTicket(state, req.body, req.params.id);
  if (!ticket) {
    res.status(404).json({ error: 'Ticket not found.' });
    return;
  }
  saveAdminStore(state);
  res.json({ state, ticket });
});

app.patch('/api/admin/notifications/read', requireAuth, (req, res) => {
  if (!requireSameOrigin(req, res)) return;
  const state = loadAdminStore();
  const targetId = typeof req.body?.id === 'string' ? req.body.id : null;
  state.notifications = state.notifications.map((n) =>
    targetId === null || n.id === targetId ? { ...n, read: true } : n,
  );
  saveAdminStore(state);
  res.json({ state });
});

app.put('/api/admin/settings', requireAuth, (req, res) => {
  if (!requireSameOrigin(req, res)) return;
  const state = loadAdminStore();
  const settings = updateSettings(state, req.body);
  saveAdminStore(state);
  res.json({ state, settings });
});

app.post('/api/admin/reset', requireAuth, (req, res) => {
  if (!requireSameOrigin(req, res)) return;
  const state = createDefaultAdminStore();
  saveAdminStore(state);
  res.json({ state });
});

const CATALOG_URL = 'https://gamanchis.com/collections/all/products.json?limit=250';
let catalogCache: { data: unknown; expiresAt: number } | null = null;

app.get('/api/catalog', async (_req, res) => {
  if (catalogCache && Date.now() < catalogCache.expiresAt) {
    res.json(catalogCache.data);
    return;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const upstream = await fetch(CATALOG_URL, { signal: controller.signal });
    if (!upstream.ok) {
      res.status(502).json({ error: 'Catalog unavailable.' });
      return;
    }
    const data = (await upstream.json()) as unknown;
    catalogCache = { data, expiresAt: Date.now() + 5 * 60 * 1000 };
    res.json(data);
  } catch {
    res.status(502).json({ error: 'Catalog unavailable.' });
  } finally {
    clearTimeout(timer);
  }
});

function resolveExpressOrigin(req: Request): string {
  const forwardedHost = req.get('x-forwarded-host')?.split(',')[0]?.trim();
  const forwardedProto = req.get('x-forwarded-proto')?.split(',')[0]?.trim();
  if (forwardedHost) {
    return `${forwardedProto || req.protocol}://${forwardedHost}`;
  }
  const host = req.get('host');
  return host ? `${req.protocol}://${host}` : '';
}

function parseExpressPagination(req: Request): { page: number; limit: number } {
  const params = new URLSearchParams();
  if (typeof req.query.page === 'string') params.set('page', req.query.page);
  if (typeof req.query.limit === 'string') params.set('limit', req.query.limit);
  return parseCatalogPagination(params);
}

app.get('/api/shiprocket/products', (req, res) => {
  res.set('Access-Control-Allow-Origin', '*');
  const state = loadAdminStore();
  const { page, limit } = parseExpressPagination(req);
  const collectionId = typeof req.query.collection_id === 'string' ? req.query.collection_id : null;
  res.json(getShiprocketProducts(state, resolveExpressOrigin(req), { page, limit, collectionId }));
});

app.get(['/api/shiprocket/collection-products', '/api/shiprocket/products-by-collection'], (req, res) => {
  res.set('Access-Control-Allow-Origin', '*');
  const collectionId = typeof req.query.collection_id === 'string' ? req.query.collection_id.trim() : '';
  if (!collectionId) {
    res.status(400).json({ error: 'collection_id query parameter is required.' });
    return;
  }
  const state = loadAdminStore();
  const { page, limit } = parseExpressPagination(req);
  res.json(getShiprocketProducts(state, resolveExpressOrigin(req), { page, limit, collectionId }));
});

app.get('/api/shiprocket/collections', (req, res) => {
  res.set('Access-Control-Allow-Origin', '*');
  const state = loadAdminStore();
  const { page, limit } = parseExpressPagination(req);
  res.json(getShiprocketCollections(state, resolveExpressOrigin(req), { page, limit }));
});

app.get('/api/shiprocket/collections/:id/products', (req, res) => {
  res.set('Access-Control-Allow-Origin', '*');
  const state = loadAdminStore();
  const { page, limit } = parseExpressPagination(req);
  res.json(getShiprocketProducts(state, resolveExpressOrigin(req), { page, limit, collectionId: req.params.id }));
});

const shiprocketConfig = (): Partial<ShiprocketConfig> => ({
  email: process.env.SHIPROCKET_EMAIL,
  password: process.env.SHIPROCKET_PASSWORD,
  pickupLocation: process.env.SHIPROCKET_PICKUP_LOCATION,
  channel: process.env.SHIPROCKET_CHANNEL,
});

function getCashfreeConfig(): CashfreeConfig | null {
  const appId = process.env.CASHFREE_APP_ID?.trim();
  const secretKey = process.env.CASHFREE_SECRET_KEY?.trim();
  if (!appId || !secretKey) return null;
  return { appId, secretKey, mode: resolveCashfreeMode(process.env.CASHFREE_ENV) };
}

app.get('/api/checkout/config', (_req, res) => {
  const cfg = getCashfreeConfig();
  res.json({ enabled: Boolean(cfg), mode: cfg?.mode ?? resolveCashfreeMode(process.env.CASHFREE_ENV) });
});

app.post('/api/checkout/quote', (req, res) => {
  if (!requireSameOrigin(req, res)) return;
  const state = loadAdminStore();
  const body = (req.body ?? {}) as Record<string, unknown>;
  const { quote, error } = quoteCheckout(state, body.items, body.discountCode);
  if (!quote) {
    res.status(400).json({ error: error ?? 'Invalid bag.' });
    return;
  }
  res.json(quote);
});

app.post('/api/checkout/create-order', async (req, res) => {
  if (!requireSameOrigin(req, res)) return;
  const cfg = getCashfreeConfig();
  if (!cfg) {
    res.status(503).json({ error: 'Online payments are not configured yet.' });
    return;
  }
  const state = loadAdminStore();
  const { pending, error } = parseCheckoutInput(state, req.body);
  if (!pending) {
    res.status(400).json({ error: error ?? 'Invalid checkout details.' });
    return;
  }
  const siteOrigin = req.get('origin') ?? `${req.protocol}://${req.get('host')}`;
  // PIN check and Cashfree order creation are independent network calls; run them
  // concurrently instead of stacking India Post latency (~1.6-2.4s) ahead of Cashfree.
  const pinPromise = verifyPostalCode(pending);
  let created: Awaited<ReturnType<typeof createCashfreeOrder>>;
  try {
    created = await createCashfreeOrder(cfg, pending, siteOrigin);
  } catch (err) {
    await pinPromise.catch(() => null);
    res.status(502).json({ error: err instanceof Error ? err.message : 'Cashfree request failed.' });
    return;
  }
  const pinError = await pinPromise;
  if (pinError) {
    res.status(400).json({ error: pinError });
    return;
  }
  saveCheckout(pending);
  res.json({
    orderId: created.cfOrderId,
    paymentSessionId: created.paymentSessionId,
    total: pending.total,
    mode: cfg.mode,
  });
});

app.post('/api/checkout/verify', async (req, res) => {
  if (!requireSameOrigin(req, res)) return;
  const cfg = getCashfreeConfig();
  if (!cfg) {
    res.status(503).json({ error: 'Online payments are not configured yet.' });
    return;
  }
  const orderId = (req.body as Record<string, unknown> | null)?.orderId;
  if (typeof orderId !== 'string' || !/^GAM_[a-z0-9_]+$/i.test(orderId)) {
    res.status(400).json({ error: 'Valid order ID is required.' });
    return;
  }
  const pending = loadCheckout(orderId);
  if (!pending) {
    res.status(404).json({ error: 'Checkout session not found.' });
    return;
  }
  const state = loadAdminStore();
  const existing = state.orders.find((o) => o.paymentReference === orderId);
  if (existing) {
    res.json({ ok: true, status: 'PAID', order: existing });
    return;
  }
  try {
    const cfOrder = await fetchCashfreeOrder(cfg, orderId);
    if (cfOrder.orderStatus === 'PAID' && cfOrder.orderAmount >= pending.total) {
      await withStoreLock(async () => {
        const fresh = loadAdminStore();
        const dup = fresh.orders.find((o) => o.paymentReference === orderId);
        if (dup) {
          res.json({ ok: true, status: 'PAID', order: dup });
          return;
        }
        const order = finalizePaidCheckout(fresh, pending);
        saveAdminStore(fresh);
        await syncOrderToShiprocket(
          {
            email: process.env.SHIPROCKET_EMAIL,
            password: process.env.SHIPROCKET_PASSWORD,
            pickupLocation: process.env.SHIPROCKET_PICKUP_LOCATION,
            channel: process.env.SHIPROCKET_CHANNEL,
          },
          order,
          pending,
        );
        if (order.shipment || order.syncError) saveAdminStore(fresh);
        saveCheckout(pending);
        res.json({ ok: true, status: 'PAID', order });
      });
      return;
    }
    res.json({ ok: false, status: cfOrder.orderStatus });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Cashfree verification failed.' });
  }
});

app.post('/api/checkout/webhook', async (req, res) => {
  const cfg = getCashfreeConfig();
  if (!cfg) {
    res.status(503).json({ error: 'Cashfree is not configured.' });
    return;
  }
  const timestamp = req.get('x-webhook-timestamp') ?? '';
  const signature = req.get('x-webhook-signature') ?? '';
  const rawBody = (req as Request & { rawBody?: string }).rawBody ?? '';
  const verified = await verifyCashfreeWebhookSignature(cfg.secretKey, timestamp, rawBody, signature);
  if (!verified) {
    res.status(401).json({ error: 'Invalid webhook signature.' });
    return;
  }
  const payload = (req.body ?? {}) as {
    data?: {
      order?: { order_id?: unknown; order_amount?: unknown };
      payment?: { payment_status?: unknown; cf_payment_id?: unknown };
    };
  };
  const orderId = typeof payload.data?.order?.order_id === 'string' ? payload.data.order.order_id : '';
  const paymentStatus = payload.data?.payment?.payment_status;
  if (paymentStatus === 'SUCCESS' && orderId) {
    const pending = loadCheckout(orderId);
    if (pending && Number(payload.data?.order?.order_amount ?? 0) >= pending.total) {
      const paymentId = payload.data?.payment?.cf_payment_id ? String(payload.data.payment.cf_payment_id) : undefined;
      await withStoreLock(async () => {
        const state = loadAdminStore();
        const order = finalizePaidCheckout(state, pending, paymentId);
        saveAdminStore(state);
        await syncOrderToShiprocket(
          {
            email: process.env.SHIPROCKET_EMAIL,
            password: process.env.SHIPROCKET_PASSWORD,
            pickupLocation: process.env.SHIPROCKET_PICKUP_LOCATION,
            channel: process.env.SHIPROCKET_CHANNEL,
          },
          order,
          pending,
        );
        if (order.shipment || order.syncError) saveAdminStore(state);
        saveCheckout(pending);
      });
    }
  }
  res.json({ ok: true });
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Not found.' });
});

if (isProd) {
  const dist = path.resolve(process.cwd(), 'dist');
  const hashedAssets = `${path.join(dist, 'assets')}${path.sep}`;
  app.use(
    express.static(dist, {
      setHeaders(res, filePath) {
        if (filePath.startsWith(hashedAssets)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    }),
  );
  app.get('*', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    return res.sendFile(path.join(dist, 'index.html'));
  });
}

app.listen(port, () => {
  console.log(`  Admin API listening on http://localhost:${port}`);
});
