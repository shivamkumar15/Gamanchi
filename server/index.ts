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
import {
  loadContent,
  mediaName,
  MEDIA_DIR,
  parseContent,
  parseUpload,
  saveContent,
  saveMedia,
} from './content';
import {
  createDefaultAdminStore,
  createOrder,
  loadAdminStore,
  parseAdminMediaUpload,
  saveAdminMedia,
  saveAdminStore,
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
  passwordHash = hashPassword(process.env.ADMIN_PASSWORD);
}
if (!passwordHash) {
  const generated = randomBytes(12).toString('base64url');
  passwordHash = hashPassword(generated);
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
app.use(express.json({ limit: '12mb' }));

function isSameOrigin(req: Request): boolean {
  const origin = req.get('origin');
  if (origin && allowedOrigins.includes(origin)) return true;
  return sameOrigin(origin, req.get('host'), req.get('x-forwarded-host'));
}

function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const auth = req.get('authorization');
  const token = auth?.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token || !verifySession(token, adminUser, secret)) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  next();
}

app.post('/api/login', (req, res) => {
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
    !verifyPassword(password, passwordHash!)
  ) {
    limiter.fail(ip);
    res.status(401).json({ error: 'Invalid username or password.' });
    return;
  }
  limiter.clear(ip);
  // Bearer token instead of a cookie: the storefront calls this API from another origin.
  res.json({ ok: true, token: signSession(adminUser, secret) });
});

app.post('/api/logout', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/session', requireAuth, (_req, res) => {
  res.json({ ok: true, username: adminUser });
});

app.get('/api/content', (_req, res) => {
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

app.patch('/api/admin/orders/:id', requireAuth, (req, res) => {
  if (!requireSameOrigin(req, res)) return;
  const state = loadAdminStore();
  const order = updateOrderStatus(state, req.params.id, req.body);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  saveAdminStore(state);
  res.json({ state, order });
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

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Not found.' });
});

if (isProd) {
  const dist = path.resolve(process.cwd(), 'dist');
  app.use(express.static(dist));
  app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.listen(port, () => {
  console.log(`  Admin API listening on http://localhost:${port}`);
});
