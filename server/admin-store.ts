import type {
  AdminCampaign,
  AdminCustomer,
  AdminDiscount,
  AdminOrder,
  AdminProduct,
  AdminStoreState,
  OrderStatus,
  StoreSettings,
  SupportTicket,
} from '../src/lib/admin-types';

// Date.now() alone collides when many records are created in the same millisecond.
let idCounter = 0;
const stamp = (): string => `${Date.now().toString(36)}${(++idCounter).toString(36)}`;
export const newId = (prefix: string): string => `${prefix}-${stamp()}`;

const MIME_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
};

export function createDefaultAdminStore(): AdminStoreState {
  return {
    products: [
      {
        id: 'prod-kesar-haldi',
        sku: 'GAM-KH-01',
        name: 'Kesar Haldi Glow',
        subtitle: 'Brightening · Warm Saffron',
        category: 'Signature Bars',
        price: 249,
        compareAtPrice: 299,
        stock: 0,
        lowStockThreshold: 15,
        sold: 0,
        pack: 'Pack of 1 · 100g',
        scentNotes: 'Kashmiri saffron, turmeric, gram flour & sandalwood oil',
        status: 'Active',
        image: '/assets/catalog/card-oat-haldi.webp',
        rating: 0,
        updatedAt: '2026-12-04T09:15:00.000Z',
      },
      {
        id: 'prod-neem-calm',
        sku: 'GAM-NC-01',
        name: 'Tulsi Neem Calm',
        subtitle: 'Fresh · Botanical Clarity',
        category: 'Signature Bars',
        price: 249,
        compareAtPrice: 299,
        stock: 0,
        lowStockThreshold: 15,
        sold: 0,
        pack: 'Pack of 1 · 100g',
        scentNotes: 'Crushed holy basil, cooling neem leaf & cedar',
        status: 'Active',
        image: '/assets/catalog/card-tulsi-neem.webp',
        rating: 0,
        updatedAt: '2026-12-04T08:40:00.000Z',
      },
    ],
    customers: [],
    orders: [],
    discounts: [],
    campaigns: [],
    notifications: [],
    tickets: [],
    settings: {
      atelierName: "Gamanchi's",
      atelierSubtitle: '',
      currencySymbol: '₹',
      lowStockDefault: 15,
      gstPercent: 12,
      freeShippingAbove: 699,
      orderAlerts: true,
      lowStockAlerts: true,
      averageRating: 0,
    },
    salesSeries: {
      '7D': [],
      '30D': [],
      '90D': [],
      '1Y': [],
    },
  };
}

/** Shared by the Node server and the Cloudflare Worker, which read from different stores. */
export function normalizeAdminStore(raw: unknown): AdminStoreState {
  const parsed = raw as Partial<AdminStoreState> | null;
  const defaults = createDefaultAdminStore();
  if (!parsed || typeof parsed !== 'object') return defaults;
  return {
    products: Array.isArray(parsed.products) ? parsed.products : defaults.products,
    orders: Array.isArray(parsed.orders) ? parsed.orders : defaults.orders,
    customers: Array.isArray(parsed.customers) ? parsed.customers : defaults.customers,
    discounts: Array.isArray(parsed.discounts) ? parsed.discounts : defaults.discounts,
    campaigns: Array.isArray(parsed.campaigns) ? parsed.campaigns : defaults.campaigns,
    notifications: Array.isArray(parsed.notifications) ? parsed.notifications : defaults.notifications,
    tickets: Array.isArray(parsed.tickets) ? parsed.tickets : defaults.tickets,
    settings:
      parsed.settings && typeof parsed.settings === 'object'
        ? { ...defaults.settings, ...parsed.settings }
        : defaults.settings,
    salesSeries:
      parsed.salesSeries && typeof parsed.salesSeries === 'object'
        ? { ...defaults.salesSeries, ...parsed.salesSeries }
        : defaults.salesSeries,
  };
}

const cleanStr = (v: unknown, max = 200): string | null => {
  if (typeof v !== 'string') return null;
  const trimmed = v.trim();
  if (!trimmed || trimmed.length > max) return null;
  return trimmed;
};

const optStr = (v: unknown, max = 500): string =>
  typeof v === 'string' ? v.trim().slice(0, max) : '';

const safeImg = (v: unknown, fallback: string): string => {
  if (typeof v !== 'string') return fallback;
  const s = v.trim();
  if (/^https?:\/\//i.test(s) || /^\/[A-Za-z0-9][\w/.-]*$/.test(s)) return s;
  return fallback;
};

const safeNum = (v: unknown, min = 0, max = 10_000_000): number | null => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
};

export function upsertProduct(state: AdminStoreState, raw: unknown, existingId?: string): AdminProduct | null {
  if (!raw || typeof raw !== 'object') return null;
  const body = raw as Record<string, unknown>;
  const name = cleanStr(body.name, 140);
  const price = safeNum(body.price, 1, 1_000_000);
  const stock = safeNum(body.stock, 0, 100_000);
  if (!name || price === null || stock === null) return null;

  const existing = existingId ? state.products.find((p) => p.id === existingId) : undefined;
  const compareRaw = body.compareAtPrice === null || body.compareAtPrice === '' ? null : safeNum(body.compareAtPrice, 1, 1_000_000);
  const category = (['Signature Bars', 'Botanical Scrubs', 'Gift Sets', 'Limited Batch'] as const).includes(
    body.category as AdminProduct['category'],
  )
    ? (body.category as AdminProduct['category'])
    : (existing?.category ?? 'Signature Bars');

  const product: AdminProduct = {
    id: existing?.id ?? newId('prod'),
    sku: cleanStr(body.sku, 40) ?? existing?.sku ?? `GAM-${Math.floor(100 + Math.random() * 900)}`,
    name,
    subtitle: optStr(body.subtitle, 120) || existing?.subtitle || 'Handcrafted Botanical Bar',
    category,
    price,
    compareAtPrice: compareRaw !== null && compareRaw > price ? compareRaw : null,
    stock: Math.round(stock),
    lowStockThreshold: Math.round(safeNum(body.lowStockThreshold, 1, 500) ?? existing?.lowStockThreshold ?? state.settings.lowStockDefault),
    sold: Math.round(safeNum(body.sold, 0, 1_000_000) ?? existing?.sold ?? 0),
    pack: optStr(body.pack, 60) || existing?.pack || 'Pack of 1 · 100g',
    scentNotes: optStr(body.scentNotes, 240) || existing?.scentNotes || 'Pure Indian botanicals & cold-pressed oils',
    status: body.status === 'Draft' ? 'Draft' : 'Active',
    image: safeImg(body.image, existing?.image ?? '/assets/catalog/card-oat-haldi.webp'),
    rating: safeNum(body.rating, 0, 5) ?? existing?.rating ?? 0,
    updatedAt: new Date().toISOString(),
  };

  if (existing) {
    state.products = state.products.map((p) => (p.id === existing.id ? product : p));
  } else {
    state.products = [product, ...state.products];
  }
  return product;
}

export function createOrder(state: AdminStoreState, raw: unknown): AdminOrder | null {
  if (!raw || typeof raw !== 'object') return null;
  const body = raw as Record<string, unknown>;
  const rawItems = Array.isArray(body.items) ? body.items : [];
  if (rawItems.length === 0) return null;

  let customer = typeof body.customerId === 'string' ? state.customers.find((c) => c.id === body.customerId) : undefined;
  const customerName = cleanStr(body.customerName, 120) ?? customer?.name;
  const customerEmail = cleanStr(body.customerEmail, 160) ?? customer?.email ?? '';
  const shippingCity = cleanStr(body.shippingCity, 80) ?? customer?.city ?? '';
  const shippingAddress = optStr(body.shippingAddress, 300) || customer?.address || shippingCity;
  if (!customerName) return null;

  // Phone/state/PIN are required by Shiprocket — persist them when supplied (createOrder used to drop them).
  const phoneRaw = typeof body.customerPhone === 'string' ? body.customerPhone : body.phone;
  const phone = typeof phoneRaw === 'string' ? phoneRaw.replace(/\D/g, '').slice(-10) : '';
  const shipState = cleanStr(body.shippingState, 80);
  const postcode = cleanStr(body.shippingPostcode, 10);

  const lineItems: AdminOrder['items'] = [];
  let subtotal = 0;

  for (const entry of rawItems) {
    if (!entry || typeof entry !== 'object') return null;
    const { productId, qty } = entry as Record<string, unknown>;
    const product = state.products.find((p) => p.id === productId);
    const parsedQty = safeNum(qty, 1, 99);
    if (!product || parsedQty === null) return null;
    const cleanQty = Math.round(parsedQty);
    lineItems.push({
      productId: product.id,
      name: product.name,
      qty: cleanQty,
      price: product.price,
      image: product.image,
    });
    subtotal += product.price * cleanQty;
  }

  let discountCode: string | null = null;
  let discountAmount = 0;
  if (typeof body.discountCode === 'string' && body.discountCode.trim()) {
    const code = body.discountCode.trim().toUpperCase();
    const disc = state.discounts.find((d) => d.code === code && d.active);
    if (disc && subtotal >= disc.minOrder && (disc.usageLimit === null || disc.usageCount < disc.usageLimit)) {
      discountCode = disc.code;
      if (disc.type === 'percentage') discountAmount = Math.round((subtotal * disc.value) / 100);
      else if (disc.type === 'fixed') discountAmount = Math.min(subtotal, disc.value);
      disc.usageCount += 1;
    }
  }

  const total = Math.max(0, subtotal - discountAmount);
  const nextNum =
    state.orders.reduce((max, o) => {
      const m = /(\d+)$/.exec(o.id);
      return m ? Math.max(max, Number(m[1])) : max;
    }, 10000) + 1;
  const orderId = `SOA${nextNum}`;
  const paymentMethod = (['UPI', 'Cashfree', 'Card', 'COD'] as const).includes(
    body.paymentMethod as AdminOrder['paymentMethod'],
  )
    ? (body.paymentMethod as AdminOrder['paymentMethod'])
    : 'UPI';

  // Deduct stock & update sold counts
  for (const li of lineItems) {
    state.products = state.products.map((p) =>
      p.id === li.productId
        ? { ...p, stock: Math.max(0, p.stock - li.qty), sold: p.sold + li.qty, updatedAt: new Date().toISOString() }
        : p,
    );
  }

  if (!customer) {
    customer = {
      id: newId('cust'),
      name: customerName,
      email: customerEmail,
      phone: optStr(body.phone, 40),
      city: shippingCity,
      address: shippingAddress,
      segment: 'New',
      ordersCount: 0,
      totalSpent: 0,
      favoriteScent: '',
      notes: '',
      joinedAt: new Date().toISOString().slice(0, 10),
      lastOrderAt: new Date().toISOString().slice(0, 10),
    };
    state.customers = [customer, ...state.customers];
  }

  customer.ordersCount += 1;
  customer.totalSpent += total;
  customer.lastOrderAt = new Date().toISOString().slice(0, 10);
  if (customer.ordersCount >= 6) customer.segment = 'VIP';
  else if (customer.ordersCount >= 2 && customer.segment === 'New') customer.segment = 'Repeat';

  const order: AdminOrder = {
    id: orderId,
    customerId: customer.id,
    customerName,
    customerEmail,
    ...(/^\d{10}$/.test(phone) ? { customerPhone: phone } : {}),
    shippingCity,
    ...(shipState ? { shippingState: shipState } : {}),
    ...(postcode && /^\d{6}$/.test(postcode) ? { shippingPostcode: postcode } : {}),
    shippingAddress,
    items: lineItems,
    subtotal,
    discountCode,
    discountAmount,
    total,
    status: 'Processing',
    paymentMethod,
    notes: optStr(body.notes, 400),
    createdAt: new Date().toISOString(),
  };

  state.orders = [order, ...state.orders];
  state.notifications = [
    {
      id: newId('notif'),
      title: `New order #${order.id} received`,
      detail: `${order.customerName} placed an order for ₹${order.total.toLocaleString('en-IN')} via ${order.paymentMethod}.`,
      time: 'Just now',
      type: 'order' as const,
      read: false,
      targetSection: 'orders' as const,
    },
    ...state.notifications,
  ].slice(0, 20);

  // Reflect order in latest chart buckets
  for (const tf of ['7D', '30D', '90D', '1Y'] as const) {
    const arr = state.salesSeries[tf];
    if (arr.length > 0) {
      const last = arr[arr.length - 1];
      last.revenue += total;
      last.orders += 1;
    }
  }

  return order;
}

export function updateOrderStatus(state: AdminStoreState, orderId: string, raw: unknown): AdminOrder | null {
  if (!raw || typeof raw !== 'object') return null;
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) return null;
  const body = raw as Record<string, unknown>;
  const validStatuses: OrderStatus[] = ['Processing', 'Shipped', 'Delivered', 'Cancelled'];
  if (typeof body.status === 'string' && validStatuses.includes(body.status as OrderStatus)) {
    order.status = body.status as OrderStatus;
  }
  if (typeof body.notes === 'string') {
    order.notes = optStr(body.notes, 400);
  }
  // Shipping/customer edits (validated; invalid values ignored) — callers sync these to Shiprocket.
  const name = cleanStr(body.customerName, 120);
  if (name) order.customerName = name;
  const email = cleanStr(body.customerEmail, 160);
  if (email && /^\S+@\S+\.\S+$/.test(email)) order.customerEmail = email;
  const phoneRaw = typeof body.customerPhone === 'string' ? body.customerPhone : body.phone;
  const phone = typeof phoneRaw === 'string' ? phoneRaw.replace(/\D/g, '').slice(-10) : '';
  if (/^\d{10}$/.test(phone)) order.customerPhone = phone;
  const address = cleanStr(body.shippingAddress, 300);
  if (address) order.shippingAddress = address;
  const city = cleanStr(body.shippingCity, 80);
  if (city) order.shippingCity = city;
  const shipState = cleanStr(body.shippingState, 80);
  if (shipState) order.shippingState = shipState;
  const postcode = cleanStr(body.shippingPostcode, 10);
  if (postcode && /^\d{6}$/.test(postcode)) order.shippingPostcode = postcode;
  if ((['UPI', 'Cashfree', 'Card', 'COD'] as const).includes(body.paymentMethod as AdminOrder['paymentMethod'])) {
    order.paymentMethod = body.paymentMethod as AdminOrder['paymentMethod'];
  }
  return order;
}

export function upsertCustomer(state: AdminStoreState, raw: unknown, existingId?: string): AdminCustomer | null {
  if (!raw || typeof raw !== 'object') return null;
  const body = raw as Record<string, unknown>;
  const name = cleanStr(body.name, 120);
  const email = cleanStr(body.email, 160);
  if (!name || !email || !/^\S+@\S+\.\S+$/.test(email)) return null;

  const existing = existingId ? state.customers.find((c) => c.id === existingId) : undefined;
  const segment = (['VIP', 'Repeat', 'New'] as const).includes(body.segment as AdminCustomer['segment'])
    ? (body.segment as AdminCustomer['segment'])
    : (existing?.segment ?? 'New');

  const customer: AdminCustomer = {
    id: existing?.id ?? newId('cust'),
    name,
    email,
    phone: optStr(body.phone, 40) || existing?.phone || '',
    city: optStr(body.city, 80) || existing?.city || '',
    address: optStr(body.address, 300) || existing?.address || '',
    segment,
    ordersCount: existing?.ordersCount ?? 0,
    totalSpent: existing?.totalSpent ?? 0,
    favoriteScent: optStr(body.favoriteScent, 100) || existing?.favoriteScent || '',
    notes: optStr(body.notes, 400),
    joinedAt: existing?.joinedAt ?? new Date().toISOString().slice(0, 10),
    lastOrderAt: existing?.lastOrderAt ?? new Date().toISOString().slice(0, 10),
  };

  if (existing) {
    state.customers = state.customers.map((c) => (c.id === existing.id ? customer : c));
  } else {
    state.customers = [customer, ...state.customers];
  }
  return customer;
}

export function upsertDiscount(state: AdminStoreState, raw: unknown, existingId?: string): AdminDiscount | null {
  if (!raw || typeof raw !== 'object') return null;
  const body = raw as Record<string, unknown>;
  const code = cleanStr(body.code, 32)?.toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (!code) return null;

  const existing = existingId ? state.discounts.find((d) => d.id === existingId) : undefined;
  const type = (['percentage', 'fixed', 'free_shipping'] as const).includes(body.type as AdminDiscount['type'])
    ? (body.type as AdminDiscount['type'])
    : (existing?.type ?? 'percentage');

  const value = type === 'free_shipping' ? 0 : (safeNum(body.value, 1, type === 'percentage' ? 90 : 50_000) ?? null);
  if (value === null) return null;

  const minOrder = safeNum(body.minOrder, 0, 100_000) ?? 0;
  const usageLimit =
    body.usageLimit === null || body.usageLimit === '' ? null : safeNum(body.usageLimit, 1, 100_000);

  const discount: AdminDiscount = {
    id: existing?.id ?? newId('disc'),
    code,
    description: optStr(body.description, 200) || existing?.description || `${code} offer`,
    type,
    value,
    minOrder,
    usageCount: existing?.usageCount ?? 0,
    usageLimit: usageLimit !== null ? Math.round(usageLimit) : null,
    active: typeof body.active === 'boolean' ? body.active : (existing?.active ?? true),
    expiresAt: optStr(body.expiresAt, 30) || existing?.expiresAt || '',
  };

  if (existing) {
    state.discounts = state.discounts.map((d) => (d.id === existing.id ? discount : d));
  } else {
    state.discounts = [discount, ...state.discounts];
  }
  return discount;
}

export function upsertCampaign(state: AdminStoreState, raw: unknown, existingId?: string): AdminCampaign | null {
  if (!raw || typeof raw !== 'object') return null;
  const body = raw as Record<string, unknown>;
  const title = cleanStr(body.title, 140);
  if (!title) return null;

  const existing = existingId ? state.campaigns.find((c) => c.id === existingId) : undefined;
  const channel = (['Email', 'Instagram', 'WhatsApp', 'Store Banner'] as const).includes(
    body.channel as AdminCampaign['channel'],
  )
    ? (body.channel as AdminCampaign['channel'])
    : (existing?.channel ?? 'Email');
  const status = (['Active', 'Scheduled', 'Draft', 'Completed'] as const).includes(
    body.status as AdminCampaign['status'],
  )
    ? (body.status as AdminCampaign['status'])
    : (existing?.status ?? 'Active');

  const campaign: AdminCampaign = {
    id: existing?.id ?? newId('camp'),
    title,
    channel,
    audience: optStr(body.audience, 80) || existing?.audience || 'All Customers',
    discountCode: typeof body.discountCode === 'string' && body.discountCode.trim() ? body.discountCode.trim().toUpperCase() : null,
    message: optStr(body.message, 400) || existing?.message || '',
    status,
    scheduledDate: optStr(body.scheduledDate, 30) || existing?.scheduledDate || new Date().toISOString().slice(0, 10),
    reach: existing?.reach ?? 0,
    clicks: existing?.clicks ?? 0,
    revenueAttributed: existing?.revenueAttributed ?? 0,
  };

  if (existing) {
    state.campaigns = state.campaigns.map((c) => (c.id === existing.id ? campaign : c));
  } else {
    state.campaigns = [campaign, ...state.campaigns];
  }
  return campaign;
}

export function upsertTicket(state: AdminStoreState, raw: unknown, existingId?: string): SupportTicket | null {
  if (!raw || typeof raw !== 'object') return null;
  const body = raw as Record<string, unknown>;
  const existing = existingId ? state.tickets.find((t) => t.id === existingId) : undefined;

  if (existing) {
    if (body.status === 'Open' || body.status === 'Resolved') existing.status = body.status;
    if (body.priority === 'High' || body.priority === 'Normal') existing.priority = body.priority;
    if (typeof body.reply === 'string') existing.reply = optStr(body.reply, 800);
    return existing;
  }

  const customerName = cleanStr(body.customerName, 100);
  const customerEmail = cleanStr(body.customerEmail, 160);
  const subject = cleanStr(body.subject, 160);
  const message = cleanStr(body.message, 800);
  if (!customerName || !customerEmail || !subject || !message) return null;

  const nextNum =
    state.tickets.reduce((max, t) => {
      const m = /(\d+)$/.exec(t.id);
      return m ? Math.max(max, Number(m[1])) : max;
    }, 100) + 1;

  const ticket: SupportTicket = {
    id: `TKT-${nextNum}`,
    customerName,
    customerEmail,
    subject,
    message,
    status: 'Open',
    priority: body.priority === 'High' ? 'High' : 'Normal',
    reply: '',
    createdAt: new Date().toISOString(),
  };
  state.tickets = [ticket, ...state.tickets];
  return ticket;
}

export function updateSettings(state: AdminStoreState, raw: unknown): StoreSettings | null {
  if (!raw || typeof raw !== 'object') return null;
  const body = raw as Record<string, unknown>;
  const next: StoreSettings = {
    atelierName: cleanStr(body.atelierName, 80) ?? state.settings.atelierName,
    atelierSubtitle: optStr(body.atelierSubtitle, 100) || state.settings.atelierSubtitle,
    currencySymbol: cleanStr(body.currencySymbol, 6) ?? state.settings.currencySymbol,
    lowStockDefault: Math.round(safeNum(body.lowStockDefault, 1, 500) ?? state.settings.lowStockDefault),
    gstPercent: safeNum(body.gstPercent, 0, 40) ?? state.settings.gstPercent,
    freeShippingAbove: Math.round(safeNum(body.freeShippingAbove, 0, 50_000) ?? state.settings.freeShippingAbove),
    orderAlerts: typeof body.orderAlerts === 'boolean' ? body.orderAlerts : state.settings.orderAlerts,
    lowStockAlerts: typeof body.lowStockAlerts === 'boolean' ? body.lowStockAlerts : state.settings.lowStockAlerts,
    averageRating: state.settings.averageRating,
  };
  state.settings = next;
  return next;
}

export function parseAdminMediaUpload(raw: unknown): { filename: string; bytes: Buffer } | null {
  if (!raw || typeof raw !== 'object') return null;
  const { name, dataUrl } = raw as Record<string, unknown>;
  if (typeof dataUrl !== 'string' || dataUrl.length > 7_000_000) return null;
  const match = /^data:(image\/(?:jpeg|png|webp|gif|avif));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) return null;
  const bytes = Buffer.from(match[2], 'base64');
  if (bytes.length === 0 || bytes.length > 5_000_000) return null;
  const slug =
    typeof name === 'string' && name.trim()
      ? name
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9_]/g, '_')
          .slice(0, 32)
      : 'product';
  const ext = MIME_EXT[match[1]];
  return { filename: `prod_${slug}_${stamp()}.${ext}`, bytes };
}
