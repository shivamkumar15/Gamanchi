// Filesystem storage for local development and the standalone Express server.
// The Cloudflare Worker keeps the same validation helpers but stores in D1/KV.
import fs from 'node:fs';
import path from 'node:path';
import type { AdminStoreState } from '../src/lib/admin-types';
import { DEFAULT_CONTENT, type EditableContent } from '../src/lib/editable-content';
import { normalizeAdminStore } from './admin-store';
import type { PendingCheckout } from './cashfree';
import { parseContent } from './content';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'content.json');
const STORE_FILE = path.join(DATA_DIR, 'admin-store.json');
const CHECKOUT_DIR = path.join(DATA_DIR, 'checkouts');
export const MEDIA_DIR = path.join(DATA_DIR, 'media');
export const ADMIN_MEDIA_DIR = MEDIA_DIR;

const writeAtomic = (target: string, bytes: string | Uint8Array): void => {
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const temp = `${target}.${process.pid}.tmp`;
  fs.writeFileSync(temp, bytes);
  fs.renameSync(temp, target);
};

export function loadContent(): EditableContent {
  try {
    return parseContent(JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'))) ?? DEFAULT_CONTENT;
  } catch {
    return DEFAULT_CONTENT;
  }
}

export function saveContent(content: EditableContent): void {
  writeAtomic(DATA_FILE, `${JSON.stringify(content, null, 2)}\n`);
}

export function saveMedia(name: string, bytes: Uint8Array): void {
  writeAtomic(path.join(MEDIA_DIR, name), bytes);
}

export function loadAdminStore(): AdminStoreState {
  try {
    return normalizeAdminStore(JSON.parse(fs.readFileSync(STORE_FILE, 'utf8')));
  } catch {
    return normalizeAdminStore(null);
  }
}

export function saveAdminStore(state: AdminStoreState): void {
  writeAtomic(STORE_FILE, `${JSON.stringify(state, null, 2)}\n`);
}

// Serializes load→mutate→save sequences that await external calls in between
// (Shiprocket/Cashfree), so two such requests cannot interleave and lose writes.
// Pure-synchronous handlers cannot interleave in Node's single thread and skip this.
let storeChain: Promise<unknown> = Promise.resolve();
export function withStoreLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = storeChain.then(fn, fn);
  storeChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export function saveAdminMedia(filename: string, bytes: Uint8Array): void {
  writeAtomic(path.join(ADMIN_MEDIA_DIR, filename), bytes);
}

const safeOrderId = (id: string): string | null => (/^GAM_[a-z0-9_]+$/i.test(id) ? id : null);

export function loadCheckout(orderId: string): PendingCheckout | null {
  const safe = safeOrderId(orderId);
  if (!safe) return null;
  try {
    return JSON.parse(fs.readFileSync(path.join(CHECKOUT_DIR, `${safe}.json`), 'utf8')) as PendingCheckout;
  } catch {
    return null;
  }
}

export function saveCheckout(pending: PendingCheckout): void {
  const safe = safeOrderId(pending.cfOrderId);
  if (!safe) return;
  writeAtomic(path.join(CHECKOUT_DIR, `${safe}.json`), `${JSON.stringify(pending, null, 2)}\n`);
}
