import type {
  AdminCampaign,
  AdminCustomer,
  AdminDiscount,
  AdminOrder,
  AdminProduct,
  AdminStoreState,
  OrderStatus,
  SalesPoint,
  ShipmentInfo,
  SupportTicket,
  TimeframeKey,
} from '../lib/admin-types';
import type { EditableContent } from '../lib/editable-content';
import { setCachedContent } from '../lib/content';

// GitHub Pages is static; when the admin API is hosted elsewhere, VITE_API_BASE points at it.
const API_BASE = (import.meta.env.VITE_API_BASE ?? '').replace(/\/$/, '');
const TOKEN_KEY = 'gamanchi_admin_token';

async function readJson<T>(url: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const res = await fetch(`${API_BASE}${url}`, { credentials: 'same-origin', ...init, headers });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const payload = (await res.json()) as { error?: string };
      if (payload?.error) message = payload.error;
    } catch {
      // ignore non-json errors
    }
    const err = new Error(message) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return (await res.json()) as T;
}

export function formatINR(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function formatCompactINR(amount: number): string {
  if (amount === 0) return '0';
  if (amount >= 100_000) {
    const lakhs = amount / 100_000;
    return `${Number.isInteger(lakhs) ? lakhs : lakhs.toFixed(1)}L`;
  }
  if (amount >= 1_000) {
    return `${Math.round(amount / 1_000)}k`;
  }
  return String(amount);
}

export function buildSalesSeriesFromOrders(
  orders: AdminOrder[],
  timeframe: TimeframeKey,
  now: Date = new Date(),
): SalesPoint[] {
  const validOrders = orders.filter((o) => o.status !== 'Cancelled');
  if (validOrders.length === 0) return [];

  const endDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const msPerDay = 86_400_000;

  if (timeframe === '1Y') {
    const buckets: Array<{ year: number; month: number; label: string; revenue: number; orders: number }> = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      buckets.push({
        year: d.getFullYear(),
        month: d.getMonth(),
        label: d.toLocaleDateString('en-IN', { month: 'short' }),
        revenue: 0,
        orders: 0,
      });
    }
    for (const o of validOrders) {
      const dt = new Date(o.createdAt);
      if (Number.isNaN(dt.getTime())) continue;
      const bucket = buckets.find((b) => b.year === dt.getFullYear() && b.month === dt.getMonth());
      if (bucket) {
        bucket.revenue += o.total;
        bucket.orders += 1;
      }
    }
    return buckets.some((b) => b.orders > 0)
      ? buckets.map(({ label, revenue, orders: count }) => ({ label, revenue, orders: count }))
      : [];
  }

  const totalDays = timeframe === '7D' ? 7 : timeframe === '30D' ? 30 : 90;
  const bucketDays = timeframe === '7D' ? 1 : timeframe === '30D' ? 5 : 15;
  const bucketCount = Math.round(totalDays / bucketDays);
  const windowStart = new Date(endDay.getTime() - totalDays * msPerDay + 1);

  const buckets = Array.from({ length: bucketCount }, (_, idx) => {
    const startMs = windowStart.getTime() + idx * bucketDays * msPerDay;
    const endMs = startMs + bucketDays * msPerDay - 1;
    const labelDate = new Date(endMs);
    return {
      startMs,
      endMs,
      label: labelDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
      revenue: 0,
      orders: 0,
    };
  });

  for (const o of validOrders) {
    const t = new Date(o.createdAt).getTime();
    if (!Number.isFinite(t)) continue;
    const bucket = buckets.find((b) => t >= b.startMs && t <= b.endMs);
    if (bucket) {
      bucket.revenue += o.total;
      bucket.orders += 1;
    }
  }

  return buckets.some((b) => b.orders > 0)
    ? buckets.map(({ label, revenue, orders: count }) => ({ label, revenue, orders: count }))
    : [];
}

export function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>): void {
  const escape = (val: string | number) => {
    const str = String(val ?? '');
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const adminApi = {
  hasToken: () => Boolean(localStorage.getItem(TOKEN_KEY)),
  login: async (username: string, password: string) => {
    const result = await readJson<{ ok: boolean; token?: string }>('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    if (result.token) localStorage.setItem(TOKEN_KEY, result.token);
    return { ok: result.ok };
  },
  logout: async () => {
    try {
      return await readJson<{ ok: boolean }>('/api/logout', { method: 'POST' });
    } finally {
      localStorage.removeItem(TOKEN_KEY);
    }
  },

  getContent: () => readJson<EditableContent>('/api/content', { cache: 'no-store' }),
  saveContent: async (content: EditableContent) => {
    const saved = await readJson<EditableContent>('/api/content', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(content),
    });
    setCachedContent(saved);
    return saved;
  },
  uploadProductMedia: (name: string, dataUrl: string) =>
    readJson<{ url: string }>('/api/admin/media', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, dataUrl }),
    }),

  getState: () => readJson<AdminStoreState>('/api/admin/state'),

  createProduct: (payload: Partial<AdminProduct>) =>
    readJson<{ state: AdminStoreState; product: AdminProduct }>('/api/admin/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  updateProduct: (id: string, payload: Partial<AdminProduct>) =>
    readJson<{ state: AdminStoreState; product: AdminProduct }>(`/api/admin/products/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  deleteProduct: (id: string) =>
    readJson<{ state: AdminStoreState }>(`/api/admin/products/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  createOrder: (payload: {
    customerId?: string;
    customerName?: string;
    customerEmail?: string;
    shippingCity?: string;
    shippingAddress?: string;
    items: Array<{ productId: string; qty: number }>;
    discountCode?: string | null;
    paymentMethod: AdminOrder['paymentMethod'];
    notes?: string;
  }) =>
    readJson<{ state: AdminStoreState; order: AdminOrder }>('/api/admin/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  updateOrder: (
    id: string,
    payload: {
      status?: OrderStatus;
      notes?: string;
      customerName?: string;
      customerEmail?: string;
      customerPhone?: string;
      shippingAddress?: string;
      shippingCity?: string;
      shippingState?: string;
      shippingPostcode?: string;
      paymentMethod?: AdminOrder['paymentMethod'];
    },
  ) =>
    readJson<{
      state: AdminStoreState;
      order: AdminOrder;
      shiprocket?: { ok: boolean; action: string; error?: string };
    }>(`/api/admin/orders/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  /** Retries the Shiprocket sync for an order and pulls its tracking status back into admin. */
  syncOrder: (id: string) =>
    readJson<{
      state: AdminStoreState;
      order: AdminOrder;
      shiprocket: { ok: boolean; action: string; error?: string };
    }>(`/api/admin/orders/${encodeURIComponent(id)}/sync`, { method: 'POST' }),
  shipOrder: (
    id: string,
    payload: {
      postcode: string;
      state: string;
      phone: string;
      length?: number;
      breadth?: number;
      height?: number;
      weight?: number;
    },
  ) =>
    readJson<{ state: AdminStoreState; order: AdminOrder; shipment: ShipmentInfo }>(
      `/api/admin/orders/${encodeURIComponent(id)}/ship`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
    ),

  createCustomer: (payload: Partial<AdminCustomer>) =>
    readJson<{ state: AdminStoreState; customer: AdminCustomer }>('/api/admin/customers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  updateCustomer: (id: string, payload: Partial<AdminCustomer>) =>
    readJson<{ state: AdminStoreState; customer: AdminCustomer }>(`/api/admin/customers/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  deleteCustomer: (id: string) =>
    readJson<{ state: AdminStoreState }>(`/api/admin/customers/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  createDiscount: (payload: Partial<AdminDiscount>) =>
    readJson<{ state: AdminStoreState; discount: AdminDiscount }>('/api/admin/discounts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  updateDiscount: (id: string, payload: Partial<AdminDiscount>) =>
    readJson<{ state: AdminStoreState; discount: AdminDiscount }>(`/api/admin/discounts/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  deleteDiscount: (id: string) =>
    readJson<{ state: AdminStoreState }>(`/api/admin/discounts/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  createCampaign: (payload: Partial<AdminCampaign>) =>
    readJson<{ state: AdminStoreState; campaign: AdminCampaign }>('/api/admin/campaigns', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  updateCampaign: (id: string, payload: Partial<AdminCampaign>) =>
    readJson<{ state: AdminStoreState; campaign: AdminCampaign }>(`/api/admin/campaigns/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  deleteCampaign: (id: string) =>
    readJson<{ state: AdminStoreState }>(`/api/admin/campaigns/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  createTicket: (payload: Partial<SupportTicket>) =>
    readJson<{ state: AdminStoreState; ticket: SupportTicket }>('/api/admin/tickets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  updateTicket: (id: string, payload: Partial<SupportTicket>) =>
    readJson<{ state: AdminStoreState; ticket: SupportTicket }>(`/api/admin/tickets/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  markNotificationsRead: (id?: string) =>
    readJson<{ state: AdminStoreState }>('/api/admin/notifications/read', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(id ? { id } : {}),
    }),
};
