// Cashfree Payment Gateway v3 client & checkout finalization (Node & Cloudflare Workers compatible).
import type { AdminOrder, AdminStoreState, OrderLineItem } from '../src/lib/admin-types';
import { newId } from './admin-store';
import { validateIndianPhone, validateShippingAddress } from '../src/lib/address';
import { BUNDLE_MIXES, FALLBACK_CATALOG, HANDLING_AND_OTHER_FEE } from '../src/lib/shopify';

export type CashfreeMode = 'sandbox' | 'production';

export interface CashfreeConfig {
  appId: string;
  secretKey: string;
  mode: CashfreeMode;
  apiVersion?: string;
}

export interface CheckoutLineItem extends OrderLineItem {
  variantId: string;
}

export interface PendingCheckout {
  cfOrderId: string;
  customerName: string;
  customerEmail: string;
  phone: string;
  shippingAddress: string;
  shippingCity: string;
  shippingState: string;
  postcode: string;
  notes: string;
  items: CheckoutLineItem[];
  subtotal: number;
  handlingFee: number;
  discountCode: string | null;
  discountAmount: number;
  total: number;
  createdAt: string;
  completedOrderId?: string;
}

export interface CheckoutQuote {
  items: CheckoutLineItem[];
  subtotal: number;
  handlingFee: number;
  discountCode: string | null;
  discountAmount: number;
  total: number;
  discountError?: string;
}

interface StockDeduction {
  productId: string;
  units: number;
}

const VARIANT_STOCK_MAP: Record<string, StockDeduction[]> = {
  '47852481413360': [
    { productId: 'prod-kesar-haldi', units: 1 },
    { productId: 'prod-neem-calm', units: 1 },
  ],
  ...Object.fromEntries(
    BUNDLE_MIXES.map((mix) => [
      mix.variantId,
      [
        ...(mix.kesar ? [{ productId: 'prod-kesar-haldi', units: mix.kesar }] : []),
        ...(mix.neem ? [{ productId: 'prod-neem-calm', units: mix.neem }] : []),
      ],
    ]),
  ),
  '47792332570864': [{ productId: 'prod-kesar-haldi', units: 1 }],
  '47792159326448': [{ productId: 'prod-kesar-haldi', units: 2 }],
  '47803195523312': [{ productId: 'prod-neem-calm', units: 1 }],
  '47855262236912': [{ productId: 'prod-neem-calm', units: 2 }],
};

const VARIANT_SKU_MAP: Record<string, string> = {
  '47852481413360': 'GAM-COMBO-02',
  ...Object.fromEntries(
    BUNDLE_MIXES.map((mix) => [
      mix.variantId,
      `GAM-P0${mix.pack}-${mix.kesar}K${mix.neem}N`,
    ]),
  ),
  '47792332570864': 'GAM-KH-01',
  '47792159326448': 'GAM-KH-02',
  '47803195523312': 'GAM-NC-01',
  '47855262236912': 'GAM-NC-02',
};

/** Fetch with a hard timeout so a stalled provider cannot hang the request (or a webhook retry). */
async function fetchTimeout(url: string, init: RequestInit, ms = 8000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

const clean = (value: unknown, max: number): string | null =>
  typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max ? value.trim() : null;

const optStr = (value: unknown, max: number): string =>
  typeof value === 'string' ? value.trim().slice(0, max) : '';

export function resolveCashfreeMode(raw?: string): CashfreeMode {
  return raw?.trim().toLowerCase() === 'production' ? 'production' : 'sandbox';
}

export function cashfreeBaseUrl(mode: CashfreeMode): string {
  return mode === 'production' ? 'https://api.cashfree.com/pg' : 'https://sandbox.cashfree.com/pg';
}

/** Computes authoritative cart pricing and validates any promo code against store state. */
export function quoteCheckout(
  state: AdminStoreState,
  rawItems: unknown,
  rawDiscountCode?: unknown,
): { quote?: CheckoutQuote; error?: string } {
  if (!Array.isArray(rawItems) || rawItems.length === 0 || rawItems.length > 50) {
    return { error: 'Your bag is empty.' };
  }

  const merged = new Map<string, number>();
  for (const entry of rawItems) {
    if (!entry || typeof entry !== 'object') return { error: 'Invalid bag item.' };
    const { variantId, qty } = entry as Record<string, unknown>;
    if (typeof variantId !== 'string') return { error: 'Invalid product variant.' };
    const count = Number(qty);
    if (!Number.isInteger(count) || count < 1 || count > 99) {
      return { error: 'Invalid item quantity.' };
    }
    merged.set(variantId, Math.min(99, (merged.get(variantId) ?? 0) + count));
  }

  const items: CheckoutLineItem[] = [];
  let subtotal = 0;
  for (const [variantId, qty] of merged.entries()) {
    const product = FALLBACK_CATALOG.find((p) => p.variantId === variantId && p.available);
    if (!product) return { error: 'One or more items in your bag are unavailable.' };
    items.push({
      variantId,
      productId: VARIANT_SKU_MAP[variantId] ?? variantId,
      name: product.title,
      qty,
      price: product.price,
      image: product.image ?? '/assets/catalog/card-oat-haldi.webp',
    });
    subtotal += product.price * qty;
  }

  let discountCode: string | null = null;
  let discountAmount = 0;
  let discountError: string | undefined;

  if (typeof rawDiscountCode === 'string' && rawDiscountCode.trim()) {
    const code = rawDiscountCode.trim().toUpperCase();
    const disc = state.discounts.find((d) => d.code === code && d.active);
    if (!disc) {
      discountError = 'Discount code is invalid or inactive.';
    } else if (disc.usageLimit !== null && disc.usageCount >= disc.usageLimit) {
      discountError = 'This discount code has reached its usage limit.';
    } else if (subtotal < disc.minOrder) {
      discountError = `Minimum order of ₹${disc.minOrder} required for ${disc.code}.`;
    } else {
      discountCode = disc.code;
      if (disc.type === 'percentage') discountAmount = Math.round((subtotal * disc.value) / 100);
      else if (disc.type === 'fixed') discountAmount = Math.min(subtotal, disc.value);
      discountAmount = Math.min(discountAmount, Math.max(0, subtotal - 1));
    }
  }

  const handlingFee = HANDLING_AND_OTHER_FEE;
  const total = Math.max(1, subtotal - discountAmount + handlingFee);
  return { quote: { items, subtotal, handlingFee, discountCode, discountAmount, total, discountError } };
}

function generateOrderId(): string {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  const rand = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `GAM_${Date.now().toString(36)}_${rand}`;
}

export function parseCheckoutInput(
  state: AdminStoreState,
  raw: unknown,
): { pending?: PendingCheckout; error?: string } {
  if (!raw || typeof raw !== 'object') return { error: 'Invalid checkout payload.' };
  const body = raw as Record<string, unknown>;

  const customerName = clean(body.customerName, 120) ?? '';
  const customerEmail = clean(body.customerEmail, 160);
  if (!customerEmail || !/^\S+@\S+\.\S+$/.test(customerEmail)) {
    return { error: 'A valid email address is required.' };
  }

  const phone = optStr(body.phone, 15).replace(/[\s-]/g, '');
  const phoneError = validateIndianPhone(phone);
  if (phoneError) return { error: phoneError };

  const shippingAddress = optStr(body.shippingAddress, 300);
  const shippingCity = optStr(body.shippingCity, 80);
  const shippingState = optStr(body.shippingState, 80);
  const postcode = optStr(body.postcode, 10);

  const addressError = validateShippingAddress({
    customerName,
    shippingAddress,
    shippingCity,
    shippingState,
    postcode,
  });
  if (addressError) return { error: addressError };

  const { quote, error } = quoteCheckout(state, body.items, body.discountCode);
  if (!quote) return { error: error ?? 'Invalid cart items.' };

  return {
    pending: {
      cfOrderId: generateOrderId(),
      customerName,
      customerEmail,
      phone,
      shippingAddress,
      shippingCity,
      shippingState,
      postcode,
      notes: optStr(body.notes, 400),
      items: quote.items,
      subtotal: quote.subtotal,
      handlingFee: quote.handlingFee,
      discountCode: quote.discountCode,
      discountAmount: quote.discountAmount,
      total: quote.total,
      createdAt: new Date().toISOString(),
    },
  };
}

function cashfreeHeaders(config: CashfreeConfig): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'x-api-version': config.apiVersion ?? '2025-01-01',
    'x-client-id': config.appId,
    'x-client-secret': config.secretKey,
  };
}

export async function createCashfreeOrder(
  config: CashfreeConfig,
  pending: PendingCheckout,
  siteOrigin: string,
): Promise<{ cfOrderId: string; paymentSessionId: string }> {
  const customerId =
    pending.customerEmail
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '_')
      .slice(0, 48) || `cust_${pending.phone}`;
  const cleanOrigin = siteOrigin.replace(/\/$/, '');

  const payload = {
    order_id: pending.cfOrderId,
    order_amount: pending.total,
    order_currency: 'INR',
    customer_details: {
      customer_id: customerId,
      customer_name: pending.customerName,
      customer_email: pending.customerEmail,
      customer_phone: pending.phone,
    },
    order_meta: {
      return_url: `${cleanOrigin}/?cf_order_id={order_id}#/checkout`,
      notify_url: `${cleanOrigin}/api/checkout/webhook`,
    },
    order_note: `Gamanchi's order (${pending.items.reduce((sum, item) => sum + item.qty, 0)} item(s))`,
  };

  const response = await fetchTimeout(`${cashfreeBaseUrl(config.mode)}/orders`, {
    method: 'POST',
    headers: cashfreeHeaders(config),
    body: JSON.stringify(payload),
  });
  const data = (await response.json().catch(() => null)) as {
    order_id?: unknown;
    payment_session_id?: unknown;
    message?: unknown;
  } | null;

  if (!response.ok || typeof data?.payment_session_id !== 'string' || !data.payment_session_id) {
    const msg = typeof data?.message === 'string' && data.message ? data.message : `Cashfree order creation failed (${response.status}).`;
    throw new Error(msg);
  }

  return {
    cfOrderId: typeof data.order_id === 'string' && data.order_id ? data.order_id : pending.cfOrderId,
    paymentSessionId: data.payment_session_id,
  };
}

export async function fetchCashfreeOrder(
  config: CashfreeConfig,
  cfOrderId: string,
): Promise<{ orderStatus: string; orderAmount: number }> {
  const response = await fetchTimeout(`${cashfreeBaseUrl(config.mode)}/orders/${encodeURIComponent(cfOrderId)}`, {
    method: 'GET',
    headers: cashfreeHeaders(config),
  });
  const data = (await response.json().catch(() => null)) as {
    order_status?: unknown;
    order_amount?: unknown;
    message?: unknown;
  } | null;

  if (!response.ok || typeof data?.order_status !== 'string') {
    const msg = typeof data?.message === 'string' && data.message ? data.message : `Cashfree order lookup failed (${response.status}).`;
    throw new Error(msg);
  }

  return {
    orderStatus: data.order_status,
    orderAmount: Number(data.order_amount ?? 0),
  };
}

const textEncoder = new TextEncoder();

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/** Verifies Cashfree's HMAC-SHA256 webhook signature over `${timestamp}${rawBody}`. */
export async function verifyCashfreeWebhookSignature(
  secretKey: string,
  timestamp: string,
  rawBody: string,
  receivedSignature: string,
): Promise<boolean> {
  if (!secretKey || !timestamp || !rawBody || !receivedSignature) return false;
  const key = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(secretKey),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sigBuffer = await crypto.subtle.sign('HMAC', key, textEncoder.encode(`${timestamp}${rawBody}`));
  const bytes = new Uint8Array(sigBuffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  const computed = btoa(binary);
  return constantTimeEqual(computed, receivedSignature.trim());
}

/** Idempotently records a paid Cashfree checkout in AdminStoreState (stock, customer, order, stats). */
export function finalizePaidCheckout(
  state: AdminStoreState,
  pending: PendingCheckout,
  paymentId?: string,
): AdminOrder {
  const existing = state.orders.find((o) => o.paymentReference === pending.cfOrderId);
  if (existing) {
    pending.completedOrderId = existing.id;
    return existing;
  }

  if (pending.discountCode) {
    const disc = state.discounts.find((d) => d.code === pending.discountCode);
    if (disc) disc.usageCount += 1;
  }

  for (const item of pending.items) {
    const deductions = VARIANT_STOCK_MAP[item.variantId] ?? [{ productId: item.productId, units: 1 }];
    for (const d of deductions) {
      const qtyDelta = d.units * item.qty;
      state.products = state.products.map((p) =>
        p.id === d.productId
          ? {
              ...p,
              stock: Math.max(0, p.stock - qtyDelta),
              sold: p.sold + qtyDelta,
              updatedAt: new Date().toISOString(),
            }
          : p,
      );
    }
  }

  const today = new Date().toISOString().slice(0, 10);
  let customer = state.customers.find(
    (c) => c.email.toLowerCase() === pending.customerEmail.toLowerCase(),
  );
  if (!customer) {
    customer = {
      id: newId('cust'),
      name: pending.customerName,
      email: pending.customerEmail,
      phone: `+91 ${pending.phone}`,
      city: pending.shippingCity,
      address: `${pending.shippingAddress}, ${pending.shippingCity}, ${pending.shippingState} ${pending.postcode}`,
      segment: 'New',
      ordersCount: 0,
      totalSpent: 0,
      favoriteScent: '',
      notes: '',
      joinedAt: today,
      lastOrderAt: today,
    };
    state.customers = [customer, ...state.customers];
  } else {
    customer.phone = `+91 ${pending.phone}`;
    customer.city = pending.shippingCity;
    customer.address = `${pending.shippingAddress}, ${pending.shippingCity}, ${pending.shippingState} ${pending.postcode}`;
  }

  customer.ordersCount += 1;
  customer.totalSpent += pending.total;
  customer.lastOrderAt = today;
  if (customer.ordersCount >= 6) customer.segment = 'VIP';
  else if (customer.ordersCount >= 2 && customer.segment === 'New') customer.segment = 'Repeat';

  const nextNum =
    state.orders.reduce((max, o) => {
      const m = /(\d+)$/.exec(o.id);
      return m ? Math.max(max, Number(m[1])) : max;
    }, 10000) + 1;
  const orderId = `SOA${nextNum}`;

  const order: AdminOrder = {
    id: orderId,
    customerId: customer.id,
    customerName: pending.customerName,
    customerEmail: pending.customerEmail,
    customerPhone: pending.phone,
    shippingCity: pending.shippingCity,
    shippingState: pending.shippingState,
    shippingPostcode: pending.postcode,
    shippingAddress: `${pending.shippingAddress}, ${pending.shippingCity}, ${pending.shippingState} ${pending.postcode}`,
    items: pending.items.map(({ productId, name, qty, price, image }) => ({
      productId,
      name,
      qty,
      price,
      image,
    })),
    subtotal: pending.subtotal,
    handlingFee: pending.handlingFee,
    discountCode: pending.discountCode,
    discountAmount: pending.discountAmount,
    total: pending.total,
    status: 'Processing',
    paymentMethod: 'Cashfree',
    paymentReference: pending.cfOrderId,
    ...(paymentId ? { paymentId } : {}),
    notes: pending.notes,
    createdAt: new Date().toISOString(),
  };

  state.orders = [order, ...state.orders];
  state.notifications = [
    {
      id: newId('notif'),
      title: `New order #${order.id} received`,
      detail: `${order.customerName} placed an order for ₹${order.total.toLocaleString('en-IN')} via Cashfree.`,
      time: 'Just now',
      type: 'order' as const,
      read: false,
      targetSection: 'orders' as const,
    },
    ...state.notifications,
  ].slice(0, 20);

  for (const tf of ['7D', '30D', '90D', '1Y'] as const) {
    const arr = state.salesSeries[tf];
    if (arr.length > 0) {
      const last = arr[arr.length - 1];
      last.revenue += pending.total;
      last.orders += 1;
    }
  }

  pending.completedOrderId = order.id;
  return order;
}
