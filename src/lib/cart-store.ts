import { FALLBACK_CATALOG } from './shopify';

export interface CartItem {
  variantId: string;
  title: string;
  price: number;
  compareAt: number | null;
  image: string | null;
  qty: number;
}

const STORAGE_KEY = 'gamanchis-cart-v1';
const MAX_QTY = 99;

export function addItem(items: CartItem[], item: Omit<CartItem, 'qty'>, qty = 1): CartItem[] {
  const existing = items.find((entry) => entry.variantId === item.variantId);
  if (existing) {
    return items.map((entry) =>
      entry.variantId === item.variantId
        ? { ...entry, qty: Math.min(MAX_QTY, entry.qty + qty) }
        : entry,
    );
  }
  return [...items, { ...item, qty: Math.min(MAX_QTY, Math.max(1, qty)) }];
}

export function setQty(items: CartItem[], variantId: string, qty: number): CartItem[] {
  if (qty < 1) return removeItem(items, variantId);
  return items.map((entry) =>
    entry.variantId === variantId ? { ...entry, qty: Math.min(MAX_QTY, Math.floor(qty)) } : entry,
  );
}

export function removeItem(items: CartItem[], variantId: string): CartItem[] {
  return items.filter((entry) => entry.variantId !== variantId);
}

export function cartCount(items: CartItem[]): number {
  return items.reduce((sum, entry) => sum + entry.qty, 0);
}

export function cartTotal(items: CartItem[]): number {
  return items.reduce((sum, entry) => sum + entry.price * entry.qty, 0);
}

function safeImage(value: unknown): string | null {
  return typeof value === 'string' && (value.startsWith('https://') || value.startsWith('/'))
    ? value
    : null;
}

/** Rebuild the cart from storage, dropping anything malformed or tampered with. */
export function parseCart(raw: string | null): CartItem[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];

  const items: CartItem[] = [];
  for (const entry of data) {
    if (typeof entry !== 'object' || entry === null) continue;
    const value = entry as Record<string, unknown>;
    const variantId =
      typeof value.variantId === 'string' && /^\d+$/.test(value.variantId)
        ? value.variantId
        : null;
    const title = typeof value.title === 'string' ? value.title.slice(0, 200) : '';
    const price =
      typeof value.price === 'number' && Number.isFinite(value.price) && value.price >= 0
        ? value.price
        : null;
    const qty =
      typeof value.qty === 'number' && Number.isInteger(value.qty) && value.qty > 0
        ? Math.min(value.qty, MAX_QTY)
        : 0;
    if (!variantId || !title || price === null || !qty) continue;
    const compareAt =
      typeof value.compareAt === 'number' && Number.isFinite(value.compareAt)
        ? value.compareAt
        : null;
    items.push({ variantId, title, price, compareAt, image: safeImage(value.image), qty });
  }
  return items;
}

/** Saved carts keep old prices, so refresh known variants to the current catalog. */
export function repriceItems(items: CartItem[]): CartItem[] {
  return items.map((item) => {
    const product = FALLBACK_CATALOG.find((p) => p.variantId === item.variantId);
    if (!product) return item;
    const nextImage =
      item.image && item.image.startsWith('/src/assets/images/editorial/')
        ? product.image
        : item.image;
    return { ...item, price: product.price, compareAt: product.compareAt, image: nextImage };
  });
}

export function loadCart(): CartItem[] {
  if (typeof window === 'undefined') return [];
  return parseCart(window.localStorage.getItem(STORAGE_KEY));
}

export function saveCart(items: CartItem[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Private mode or a full quota: the in-memory cart still works for this visit.
  }
}
