import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const KEY_LEN = 64;
export const SESSION_COOKIE = 'gamanchi_admin';
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  return `scrypt$${salt}$${scryptSync(password, salt, KEY_LEN).toString('hex')}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, salt, hex] = stored.split('$');
  if (scheme !== 'scrypt' || !salt || !hex) return false;
  const expected = Buffer.from(hex, 'hex');
  if (expected.length !== KEY_LEN) return false;
  return timingSafeEqual(expected, scryptSync(password, salt, KEY_LEN));
}

export function signSession(username: string, secret: string): string {
  const payload = Buffer.from(
    JSON.stringify({ u: username, exp: Date.now() + SESSION_TTL_MS }),
  ).toString('base64url');
  return `${payload}.${createHmac('sha256', secret).update(payload).digest('base64url')}`;
}

export function verifySession(token: string, username: string, secret: string): boolean {
  const [payload, signature] = token.split('.');
  if (!payload || !signature) return false;
  const expected = createHmac('sha256', secret).update(payload).digest();
  const actual = Buffer.from(signature, 'base64url');
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString()) as {
      u?: unknown;
      exp?: unknown;
    };
    return data.u === username && typeof data.exp === 'number' && data.exp > Date.now();
  } catch {
    return false;
  }
}

export function readCookie(header: string | undefined, name: string): string | null {
  for (const part of (header ?? '').split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) {
      try {
        return decodeURIComponent(rest.join('='));
      } catch {
        return null;
      }
    }
  }
  return null;
}

/** Compares the Origin host to the request host, trusting a proxy's X-Forwarded-Host. */
export function sameOrigin(
  origin: string | undefined,
  host: string | undefined,
  forwardedHost?: string,
): boolean {
  if (!origin) return true;
  const target = (forwardedHost ?? host ?? '').split(',')[0].trim();
  if (!target) return false;
  try {
    return new URL(origin).hostname === new URL(`http://${target}`).hostname;
  } catch {
    return false;
  }
}

/** Fixed-window lockout, keyed by client IP. Nothing is persisted. */
export class LoginLimiter {
  private attempts = new Map<string, { count: number; until: number }>();

  constructor(
    private max = 5,
    private windowMs = 15 * 60 * 1000,
  ) {}

  blocked(ip: string): boolean {
    const entry = this.attempts.get(ip);
    if (!entry || entry.until <= Date.now()) return false;
    return entry.count >= this.max;
  }

  fail(ip: string): void {
    const now = Date.now();
    const entry = this.attempts.get(ip);
    if (!entry || entry.until <= now) this.attempts.set(ip, { count: 1, until: now + this.windowMs });
    else entry.count += 1;
  }

  clear(ip: string): void {
    this.attempts.delete(ip);
  }
}
