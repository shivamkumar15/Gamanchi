// Web Crypto only: the same code runs in Node (local Express) and in Workers (Cloudflare).
const enc = new TextEncoder();
const dec = new TextDecoder();
// 60k keeps PBKDF2 inside the Workers free-plan per-request CPU budget.
const ITERATIONS = 60_000;

export const SESSION_COOKIE = 'gamanchi_admin';
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;

const toBase64Url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

// TS 7 distinguishes ArrayBuffer-backed views; crypto.subtle needs the narrow type.
const buffer = (value: Uint8Array): ArrayBuffer => new Uint8Array(value).buffer as ArrayBuffer;

const fromBase64Url = (value: string): Uint8Array => {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (value.length % 4)) % 4);
  return Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
};

const toHex = (bytes: Uint8Array): string =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

const fromHex = (hex: string): Uint8Array | null => {
  if (!/^[0-9a-f]+$/i.test(hex) || hex.length % 2 !== 0) return null;
  return Uint8Array.from(hex.match(/../g)!, (pair) => parseInt(pair, 16));
};

const constantTimeEqual = (a: Uint8Array, b: Uint8Array): boolean => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
};

async function deriveKey(password: string, salt: Uint8Array): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', buffer(enc.encode(password)), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: buffer(salt), iterations: ITERATIONS, hash: 'SHA-256' },
    key,
    256,
  );
  return new Uint8Array(bits);
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${toHex(salt)}$${toHex(await deriveKey(password, salt))}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, saltHex, hashHex] = stored.split('$');
  if (scheme !== 'pbkdf2' || !saltHex || !hashHex) return false;
  const salt = fromHex(saltHex);
  const expected = fromHex(hashHex);
  if (!salt || !expected || expected.length !== 32) return false;
  return constantTimeEqual(expected, await deriveKey(password, salt));
}

async function hmacKey(secret: string, usage: 'sign' | 'verify'): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', buffer(enc.encode(secret)), { name: 'HMAC', hash: 'SHA-256' }, false, [
    usage,
  ]);
}

export async function signSession(username: string, secret: string): Promise<string> {
  const payload = toBase64Url(enc.encode(JSON.stringify({ u: username, exp: Date.now() + SESSION_TTL_MS })));
  const signature = await crypto.subtle.sign(
    'HMAC',
    await hmacKey(secret, 'sign'),
    buffer(enc.encode(payload)),
  );
  return `${payload}.${toBase64Url(new Uint8Array(signature))}`;
}

export async function verifySession(token: string, username: string, secret: string): Promise<boolean> {
  const [payload, signature] = token.split('.');
  if (!payload || !signature) return false;
  let valid = false;
  try {
    valid = await crypto.subtle.verify(
      'HMAC',
      await hmacKey(secret, 'verify'),
      buffer(fromBase64Url(signature)),
      buffer(enc.encode(payload)),
    );
  } catch {
    return false; // malformed base64url in a forged token must be a 401, not a 500
  }
  if (!valid) return false;
  try {
    const data = JSON.parse(dec.decode(fromBase64Url(payload))) as { u?: unknown; exp?: unknown };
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
    // Bound map growth from rotating-IP bots: drop expired entries when large.
    if (this.attempts.size > 5000) {
      for (const [key, entry] of this.attempts) {
        if (entry.until <= now) this.attempts.delete(key);
      }
    }
    const entry = this.attempts.get(ip);
    if (!entry || entry.until <= now) this.attempts.set(ip, { count: 1, until: now + this.windowMs });
    else entry.count += 1;
  }

  clear(ip: string): void {
    this.attempts.delete(ip);
  }
}
