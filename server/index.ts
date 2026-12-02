import { randomBytes } from 'node:crypto';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type Request, type Response, type NextFunction } from 'express';

dotenv.config({ path: '.env.local' });
dotenv.config();
import {
  hashPassword,
  LoginLimiter,
  readCookie,
  SESSION_COOKIE,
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

const isProd = process.env.NODE_ENV === 'production';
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
app.use(express.json({ limit: '12mb' }));

function sameOrigin(req: Request): boolean {
  const origin = req.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).host === req.get('host');
  } catch {
    return false;
  }
}

function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const token = readCookie(req.headers.cookie, SESSION_COOKIE);
  if (!token || !verifySession(token, adminUser, secret)) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  next();
}

function cookieOptions(req: Request) {
  return {
    httpOnly: true,
    sameSite: 'strict' as const,
    secure: req.secure || req.get('x-forwarded-proto') === 'https',
    path: '/',
    maxAge: 8 * 60 * 60 * 1000,
  };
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
  res.cookie(SESSION_COOKIE, signSession(adminUser, secret), cookieOptions(req));
  res.json({ ok: true });
});

app.post('/api/logout', (_req, res) => {
  res.clearCookie(SESSION_COOKIE, { path: '/' });
  res.json({ ok: true });
});

app.get('/api/session', requireAuth, (_req, res) => {
  res.json({ ok: true, username: adminUser });
});

app.get('/api/content', (_req, res) => {
  res.json(loadContent());
});

app.put('/api/content', requireAuth, (req, res) => {
  if (!sameOrigin(req)) {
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
  if (!/^[a-z_]+\.(?:jpg|png|webp|gif|avif)$/.test(file)) {
    res.status(400).end();
    return;
  }
  res.set('Cache-Control', 'public, max-age=3600');
  res.sendFile(path.join(MEDIA_DIR, file), (error) => {
    if (error && !res.headersSent) res.status(404).end();
  });
});

app.post('/api/media', requireAuth, (req, res) => {
  if (!sameOrigin(req)) {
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
