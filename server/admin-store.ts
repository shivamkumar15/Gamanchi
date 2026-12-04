import fs from 'node:fs';
import path from 'node:path';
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

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_FILE = path.join(DATA_DIR, 'admin-store.json');
export const ADMIN_MEDIA_DIR = path.join(DATA_DIR, 'media');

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
        price: 499,
        compareAtPrice: 599,
        stock: 64,
        lowStockThreshold: 15,
        sold: 1240,
        pack: 'Pack of 2 · 200g',
        scentNotes: 'Kashmiri saffron, wild turmeric & white jasmine',
        status: 'Active',
        image: '/src/assets/images/editorial/card-oat-haldi.jpg',
        rating: 4.9,
        updatedAt: '2026-12-04T09:15:00.000Z',
      },
      {
        id: 'prod-neem-calm',
        sku: 'GAM-NC-02',
        name: 'Tulsi Neem Calm',
        subtitle: 'Fresh · Botanical Clarity',
        category: 'Signature Bars',
        price: 449,
        compareAtPrice: 549,
        stock: 52,
        lowStockThreshold: 15,
        sold: 980,
        pack: 'Pack of 2 · 200g',
        scentNotes: 'Crushed holy basil, cooling neem leaf & cedar',
        status: 'Active',
        image: '/src/assets/images/editorial/card-tulsi-neem.jpg',
        rating: 4.8,
        updatedAt: '2026-12-04T08:40:00.000Z',
      },
      {
        id: 'prod-rose-glow',
        sku: 'GAM-RG-03',
        name: 'Rose & Sandalwood Glow',
        subtitle: 'Soothing · Woodsy Floral',
        category: 'Signature Bars',
        price: 499,
        compareAtPrice: 599,
        stock: 38,
        lowStockThreshold: 15,
        sold: 876,
        pack: 'Pack of 2 · 200g',
        scentNotes: 'Damask rose petal, red sandalwood & sweet almond',
        status: 'Active',
        image: '/src/assets/images/soap_haldi_bar_3d_1795627426027.jpg',
        rating: 4.8,
        updatedAt: '2026-12-03T16:20:00.000Z',
      },
      {
        id: 'prod-charcoal-detox',
        sku: 'GAM-CD-04',
        name: 'Charcoal Detox Soap',
        subtitle: 'Deep Cleanse · Bamboo Charcoal',
        category: 'Botanical Scrubs',
        price: 399,
        compareAtPrice: 499,
        stock: 12,
        lowStockThreshold: 15,
        sold: 642,
        pack: 'Pack of 1 · 125g',
        scentNotes: 'Activated bamboo charcoal, tea tree & vetiver',
        status: 'Active',
        image: '/src/assets/images/soap_bar_3d_1795626971609.jpg',
        rating: 4.7,
        updatedAt: '2026-12-04T10:05:00.000Z',
      },
      {
        id: 'prod-atelier-duo',
        sku: 'GAM-GD-05',
        name: 'Atelier Ritual Duo Box',
        subtitle: 'Gift Ready · Both Signature Bars',
        category: 'Gift Sets',
        price: 899,
        compareAtPrice: 1199,
        stock: 29,
        lowStockThreshold: 10,
        sold: 518,
        pack: 'Gift Box · 2 × 125g',
        scentNotes: 'Kesar Haldi + Tulsi Neem wrapped in kraft & twine',
        status: 'Active',
        image: '/src/assets/images/editorial/gift-box.jpg',
        rating: 4.9,
        updatedAt: '2026-12-02T14:00:00.000Z',
      },
      {
        id: 'prod-vetiver-scrub',
        sku: 'GAM-VS-06',
        name: 'Vetiver & Oat Reserve',
        subtitle: 'Limited Batch · Cold-Cured',
        category: 'Limited Batch',
        price: 549,
        compareAtPrice: null,
        stock: 9,
        lowStockThreshold: 12,
        sold: 314,
        pack: 'Pack of 1 · 125g',
        scentNotes: 'Khus root, colloidal oat & raw forest honey',
        status: 'Active',
        image: '/src/assets/images/editorial/story-craft.jpg',
        rating: 4.8,
        updatedAt: '2026-12-01T11:30:00.000Z',
      },
    ],
    customers: [
      {
        id: 'cust-1',
        name: 'Ananya Deshmukh',
        email: 'ananya.deshmukh@example.com',
        phone: '+91 98204 51290',
        city: 'Mumbai',
        address: '14B Pali Hill, Bandra West, Mumbai 400050',
        segment: 'VIP',
        ordersCount: 9,
        totalSpent: 7490,
        favoriteScent: 'Warm Saffron & Haldi',
        notes: 'Prefers plastic-free kraft gift wrapping.',
        joinedAt: '2026-03-14',
        lastOrderAt: '2026-12-04',
      },
      {
        id: 'cust-2',
        name: 'Rohan Kulkarni',
        email: 'rohan.k@example.com',
        phone: '+91 98861 34019',
        city: 'Bengaluru',
        address: '42 12th Main, Indiranagar, Bengaluru 560038',
        segment: 'Repeat',
        ordersCount: 5,
        totalSpent: 4120,
        favoriteScent: 'Fresh Tulsi & Neem',
        notes: 'Orders Neem Calm twin packs monthly.',
        joinedAt: '2026-06-08',
        lastOrderAt: '2026-12-04',
      },
      {
        id: 'cust-3',
        name: 'Meera Nair',
        email: 'meera.nair@example.com',
        phone: '+91 98450 77812',
        city: 'Kochi',
        address: '8 Marine Drive Promenade, Ernakulam, Kochi 682031',
        segment: 'VIP',
        ordersCount: 7,
        totalSpent: 6280,
        favoriteScent: 'Woody Sandalwood',
        notes: 'Corporate gifting inquiry in Q4.',
        joinedAt: '2026-04-21',
        lastOrderAt: '2026-12-03',
      },
      {
        id: 'cust-4',
        name: 'Kabir Malhotra',
        email: 'kabir.malhotra@example.com',
        phone: '+91 98112 66403',
        city: 'New Delhi',
        address: 'D-27 Defence Colony, New Delhi 110024',
        segment: 'Repeat',
        ordersCount: 3,
        totalSpent: 2747,
        favoriteScent: 'Charcoal & Vetiver',
        notes: '',
        joinedAt: '2026-08-19',
        lastOrderAt: '2026-12-02',
      },
      {
        id: 'cust-5',
        name: 'Priya Subramanian',
        email: 'priya.subra@example.com',
        phone: '+91 98401 23984',
        city: 'Chennai',
        address: '19 Boat Club Road, RA Puram, Chennai 600028',
        segment: 'New',
        ordersCount: 1,
        totalSpent: 1199,
        favoriteScent: 'Floral Rose',
        notes: 'First-time quiz buyer.',
        joinedAt: '2026-12-01',
        lastOrderAt: '2026-12-01',
      },
      {
        id: 'cust-6',
        name: 'Devika Joshi',
        email: 'devika.joshi@example.com',
        phone: '+91 97654 19022',
        city: 'Pune',
        address: '7 Prabhat Road, Deccan Gymkhana, Pune 411004',
        segment: 'Repeat',
        ordersCount: 4,
        totalSpent: 3596,
        favoriteScent: 'Warm Saffron & Haldi',
        notes: '',
        joinedAt: '2026-07-11',
        lastOrderAt: '2026-11-29',
      },
    ],
    orders: [
      {
        id: 'SOA10048',
        customerId: 'cust-1',
        customerName: 'Ananya Deshmukh',
        customerEmail: 'ananya.deshmukh@example.com',
        shippingCity: 'Mumbai',
        shippingAddress: '14B Pali Hill, Bandra West, Mumbai 400050',
        items: [
          {
            productId: 'prod-atelier-duo',
            name: 'Atelier Ritual Duo Box',
            qty: 1,
            price: 899,
            image: '/src/assets/images/editorial/gift-box.jpg',
          },
          {
            productId: 'prod-charcoal-detox',
            name: 'Charcoal Detox Soap',
            qty: 1,
            price: 400,
            image: '/src/assets/images/soap_bar_3d_1795626971609.jpg',
          },
        ],
        subtotal: 1299,
        discountCode: null,
        discountAmount: 0,
        total: 1299,
        status: 'Delivered',
        paymentMethod: 'UPI',
        notes: 'Leave with building concierge.',
        createdAt: '2026-12-04T14:20:00.000Z',
      },
      {
        id: 'SOA10047',
        customerId: 'cust-2',
        customerName: 'Rohan Kulkarni',
        customerEmail: 'rohan.k@example.com',
        shippingCity: 'Bengaluru',
        shippingAddress: '42 12th Main, Indiranagar, Bengaluru 560038',
        items: [
          {
            productId: 'prod-neem-calm',
            name: 'Tulsi Neem Calm',
            qty: 2,
            price: 449,
            image: '/src/assets/images/editorial/card-tulsi-neem.jpg',
          },
        ],
        subtotal: 899,
        discountCode: null,
        discountAmount: 0,
        total: 899,
        status: 'Processing',
        paymentMethod: 'Cashfree',
        notes: 'Pack fresh batch.',
        createdAt: '2026-12-04T12:10:00.000Z',
      },
      {
        id: 'SOA10046',
        customerId: 'cust-3',
        customerName: 'Meera Nair',
        customerEmail: 'meera.nair@example.com',
        shippingCity: 'Kochi',
        shippingAddress: '8 Marine Drive Promenade, Ernakulam, Kochi 682031',
        items: [
          {
            productId: 'prod-kesar-haldi',
            name: 'Kesar Haldi Glow',
            qty: 3,
            price: 499,
            image: '/src/assets/images/editorial/card-oat-haldi.jpg',
          },
        ],
        subtotal: 1499,
        discountCode: null,
        discountAmount: 0,
        total: 1499,
        status: 'Shipped',
        paymentMethod: 'Card',
        notes: 'Dispatched via BlueDart.',
        createdAt: '2026-12-03T17:45:00.000Z',
      },
      {
        id: 'SOA10045',
        customerId: 'cust-4',
        customerName: 'Kabir Malhotra',
        customerEmail: 'kabir.malhotra@example.com',
        shippingCity: 'New Delhi',
        shippingAddress: 'D-27 Defence Colony, New Delhi 110024',
        items: [
          {
            productId: 'prod-rose-glow',
            name: 'Rose & Sandalwood Glow',
            qty: 1,
            price: 499,
            image: '/src/assets/images/soap_haldi_bar_3d_1795627426027.jpg',
          },
          {
            productId: 'prod-charcoal-detox',
            name: 'Charcoal Detox Soap',
            qty: 1,
            price: 250,
            image: '/src/assets/images/soap_bar_3d_1795626971609.jpg',
          },
        ],
        subtotal: 749,
        discountCode: null,
        discountAmount: 0,
        total: 749,
        status: 'Delivered',
        paymentMethod: 'UPI',
        notes: '',
        createdAt: '2026-12-03T10:05:00.000Z',
      },
      {
        id: 'SOA10044',
        customerId: 'cust-5',
        customerName: 'Priya Subramanian',
        customerEmail: 'priya.subra@example.com',
        shippingCity: 'Chennai',
        shippingAddress: '19 Boat Club Road, RA Puram, Chennai 600028',
        items: [
          {
            productId: 'prod-atelier-duo',
            name: 'Atelier Ritual Duo Box',
            qty: 1,
            price: 899,
            image: '/src/assets/images/editorial/gift-box.jpg',
          },
          {
            productId: 'prod-vetiver-scrub',
            name: 'Vetiver & Oat Reserve',
            qty: 1,
            price: 300,
            image: '/src/assets/images/editorial/story-craft.jpg',
          },
        ],
        subtotal: 1199,
        discountCode: 'WELCOME10',
        discountAmount: 0,
        total: 1199,
        status: 'Processing',
        paymentMethod: 'COD',
        notes: 'Include handwritten gift note.',
        createdAt: '2026-12-02T19:30:00.000Z',
      },
      {
        id: 'SOA10043',
        customerId: 'cust-6',
        customerName: 'Devika Joshi',
        customerEmail: 'devika.joshi@example.com',
        shippingCity: 'Pune',
        shippingAddress: '7 Prabhat Road, Deccan Gymkhana, Pune 411004',
        items: [
          {
            productId: 'prod-kesar-haldi',
            name: 'Kesar Haldi Glow',
            qty: 2,
            price: 499,
            image: '/src/assets/images/editorial/card-oat-haldi.jpg',
          },
        ],
        subtotal: 998,
        discountCode: 'RITUAL15',
        discountAmount: 150,
        total: 848,
        status: 'Processing',
        paymentMethod: 'UPI',
        notes: '',
        createdAt: '2026-12-02T11:15:00.000Z',
      },
      {
        id: 'SOA10042',
        customerId: 'cust-1',
        customerName: 'Ananya Deshmukh',
        customerEmail: 'ananya.deshmukh@example.com',
        shippingCity: 'Mumbai',
        shippingAddress: '14B Pali Hill, Bandra West, Mumbai 400050',
        items: [
          {
            productId: 'prod-neem-calm',
            name: 'Tulsi Neem Calm',
            qty: 3,
            price: 449,
            image: '/src/assets/images/editorial/card-tulsi-neem.jpg',
          },
        ],
        subtotal: 1347,
        discountCode: null,
        discountAmount: 0,
        total: 1347,
        status: 'Shipped',
        paymentMethod: 'Cashfree',
        notes: '',
        createdAt: '2026-12-01T15:00:00.000Z',
      },
      {
        id: 'SOA10041',
        customerId: 'cust-3',
        customerName: 'Meera Nair',
        customerEmail: 'meera.nair@example.com',
        shippingCity: 'Kochi',
        shippingAddress: '8 Marine Drive Promenade, Ernakulam, Kochi 682031',
        items: [
          {
            productId: 'prod-rose-glow',
            name: 'Rose & Sandalwood Glow',
            qty: 2,
            price: 499,
            image: '/src/assets/images/soap_haldi_bar_3d_1795627426027.jpg',
          },
        ],
        subtotal: 998,
        discountCode: null,
        discountAmount: 0,
        total: 998,
        status: 'Delivered',
        paymentMethod: 'Card',
        notes: '',
        createdAt: '2026-11-30T09:40:00.000Z',
      },
    ],
    discounts: [
      {
        id: 'disc-1',
        code: 'RITUAL15',
        description: '15% off winter botanical rituals',
        type: 'percentage',
        value: 15,
        minOrder: 799,
        usageCount: 48,
        usageLimit: 100,
        active: true,
        expiresAt: '2026-12-31',
      },
      {
        id: 'disc-2',
        code: 'WELCOME10',
        description: '10% off first Soap Atelier order',
        type: 'percentage',
        value: 10,
        minOrder: 399,
        usageCount: 132,
        usageLimit: 500,
        active: true,
        expiresAt: '2027-03-31',
      },
      {
        id: 'disc-3',
        code: 'FESTIVEDUO',
        description: 'Flat ₹150 off gift box collections',
        type: 'fixed',
        value: 150,
        minOrder: 899,
        usageCount: 29,
        usageLimit: 75,
        active: true,
        expiresAt: '2026-12-25',
      },
      {
        id: 'disc-4',
        code: 'FREESHIP',
        description: 'Complimentary express shipping across India',
        type: 'free_shipping',
        value: 0,
        minOrder: 499,
        usageCount: 84,
        usageLimit: null,
        active: false,
        expiresAt: '2027-01-15',
      },
    ],
    campaigns: [
      {
        id: 'camp-1',
        title: 'Winter Saffron & Haldi Ritual',
        channel: 'Email',
        audience: 'VIP Buyers',
        discountCode: 'RITUAL15',
        message: 'Warm golden Kesar & wild Haldi bars crafted for dry winter mornings.',
        status: 'Active',
        scheduledDate: '2026-12-01',
        reach: 4280,
        clicks: 912,
        revenueAttributed: 68450,
      },
      {
        id: 'camp-2',
        title: 'Gift the Goodness Holiday Boxes',
        channel: 'Instagram',
        audience: 'All Customers',
        discountCode: 'FESTIVEDUO',
        message: 'Hand-wrapped twin soap gift sets tied with twine and eucalyptus.',
        status: 'Active',
        scheduledDate: '2026-12-03',
        reach: 12400,
        clicks: 1640,
        revenueAttributed: 54200,
      },
      {
        id: 'camp-3',
        title: 'Neem Calm Refill Reminder',
        channel: 'WhatsApp',
        audience: 'Repeat Buyers',
        discountCode: 'WELCOME10',
        message: 'Time to refresh your evening Tulsi Neem ritual? Tap to reorder.',
        status: 'Scheduled',
        scheduledDate: '2026-12-10',
        reach: 0,
        clicks: 0,
        revenueAttributed: 0,
      },
    ],
    notifications: [
      {
        id: 'notif-1',
        title: 'Low stock: Charcoal Detox Soap',
        detail: 'Only 12 bars remaining in inventory.',
        time: '14m ago',
        type: 'inventory',
        read: false,
        targetSection: 'products',
      },
      {
        id: 'notif-2',
        title: 'New order #SOA10047 received',
        detail: 'Rohan Kulkarni placed an order for ₹899 via Cashfree.',
        time: '1h ago',
        type: 'order',
        read: false,
        targetSection: 'orders',
      },
      {
        id: 'notif-3',
        title: 'Winter Saffron campaign milestone',
        detail: 'Reached ₹68,450 in attributed sales with 21.3% CTR.',
        time: '3h ago',
        type: 'campaign',
        read: true,
        targetSection: 'marketing',
      },
    ],
    tickets: [
      {
        id: 'TKT-204',
        customerName: 'Priya Subramanian',
        customerEmail: 'priya.subra@example.com',
        subject: 'Custom handwritten note for #SOA10044',
        message: 'Hi team, could you please add "Warmest wishes on your new home" inside the kraft gift box?',
        status: 'Open',
        priority: 'High',
        reply: '',
        createdAt: '2026-12-04T11:20:00.000Z',
      },
      {
        id: 'TKT-203',
        customerName: 'Kabir Malhotra',
        customerEmail: 'kabir.malhotra@example.com',
        subject: 'Bulk wedding favour enquiry (120 bars)',
        message: 'Looking for custom embossed Kesar Haldi and Neem Calm mini bars for February.',
        status: 'Open',
        priority: 'Normal',
        reply: '',
        createdAt: '2026-12-03T16:10:00.000Z',
      },
      {
        id: 'TKT-202',
        customerName: 'Ananya Deshmukh',
        customerEmail: 'ananya.deshmukh@example.com',
        subject: 'Invoice copy for November order',
        message: 'Received my box safely! Could you share the GST invoice PDF?',
        status: 'Resolved',
        priority: 'Normal',
        reply: 'Shared invoice copy via email and marked order delivered.',
        createdAt: '2026-12-01T09:00:00.000Z',
      },
    ],
    settings: {
      atelierName: "Gamanchi's",
      atelierSubtitle: 'The Soap Atelier',
      currencySymbol: '₹',
      lowStockDefault: 15,
      gstPercent: 12,
      freeShippingAbove: 699,
      orderAlerts: true,
      lowStockAlerts: true,
      averageRating: 4.8,
    },
    salesSeries: {
      '7D': [
        { label: 'Nov 28', revenue: 28400, orders: 32 },
        { label: 'Nov 29', revenue: 34200, orders: 39 },
        { label: 'Nov 30', revenue: 31800, orders: 36 },
        { label: 'Dec 1', revenue: 42600, orders: 48 },
        { label: 'Dec 2', revenue: 39100, orders: 44 },
        { label: 'Dec 3', revenue: 48900, orders: 56 },
        { label: 'Dec 4', revenue: 52300, orders: 61 },
      ],
      '30D': [
        { label: 'Nov 1', revenue: 46000, orders: 148 },
        { label: 'Nov 4', revenue: 72000, orders: 172 },
        { label: 'Nov 8', revenue: 91000, orders: 194 },
        { label: 'Nov 11', revenue: 66000, orders: 160 },
        { label: 'Nov 15', revenue: 104000, orders: 215 },
        { label: 'Nov 18', revenue: 94000, orders: 202 },
        { label: 'Nov 22', revenue: 128450, orders: 248 },
        { label: 'Nov 26', revenue: 97000, orders: 210 },
        { label: 'Nov 30', revenue: 129500, orders: 256 },
      ],
      '90D': [
        { label: 'Sep W2', revenue: 142000, orders: 280 },
        { label: 'Sep W4', revenue: 168000, orders: 324 },
        { label: 'Oct W2', revenue: 154000, orders: 298 },
        { label: 'Oct W4', revenue: 198000, orders: 382 },
        { label: 'Nov W1', revenue: 215000, orders: 412 },
        { label: 'Nov W2', revenue: 234000, orders: 446 },
        { label: 'Nov W3', revenue: 248750, orders: 472 },
        { label: 'Dec W1', revenue: 271400, orders: 514 },
      ],
      '1Y': [
        { label: 'Jan', revenue: 118000, orders: 230 },
        { label: 'Mar', revenue: 146000, orders: 284 },
        { label: 'May', revenue: 164000, orders: 318 },
        { label: 'Jul', revenue: 189000, orders: 365 },
        { label: 'Sep', revenue: 214000, orders: 410 },
        { label: 'Oct', revenue: 238000, orders: 452 },
        { label: 'Nov', revenue: 248750, orders: 484 },
        { label: 'Dec', revenue: 286000, orders: 540 },
      ],
    },
  };
}

export function loadAdminStore(): AdminStoreState {
  try {
    const raw = fs.readFileSync(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<AdminStoreState>;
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
  } catch {
    return createDefaultAdminStore();
  }
}

export function saveAdminStore(state: AdminStoreState): void {
  fs.mkdirSync(path.dirname(STORE_FILE), { recursive: true });
  const temp = `${STORE_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(temp, `${JSON.stringify(state, null, 2)}\n`);
  fs.renameSync(temp, STORE_FILE);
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
    id: existing?.id ?? `prod-${Date.now().toString(36)}`,
    sku: cleanStr(body.sku, 40) ?? existing?.sku ?? `GAM-${Math.floor(100 + Math.random() * 900)}`,
    name,
    subtitle: optStr(body.subtitle, 120) || existing?.subtitle || 'Handcrafted Botanical Bar',
    category,
    price,
    compareAtPrice: compareRaw !== null && compareRaw > price ? compareRaw : null,
    stock: Math.round(stock),
    lowStockThreshold: Math.round(safeNum(body.lowStockThreshold, 1, 500) ?? existing?.lowStockThreshold ?? state.settings.lowStockDefault),
    sold: Math.round(safeNum(body.sold, 0, 1_000_000) ?? existing?.sold ?? 0),
    pack: optStr(body.pack, 60) || existing?.pack || 'Pack of 1 · 125g',
    scentNotes: optStr(body.scentNotes, 240) || existing?.scentNotes || 'Pure Indian botanicals & cold-pressed oils',
    status: body.status === 'Draft' ? 'Draft' : 'Active',
    image: safeImg(body.image, existing?.image ?? '/src/assets/images/editorial/card-oat-haldi.jpg'),
    rating: safeNum(body.rating, 1, 5) ?? existing?.rating ?? 4.8,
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
  const customerEmail = cleanStr(body.customerEmail, 160) ?? customer?.email ?? 'guest@gamanchis.com';
  const shippingCity = cleanStr(body.shippingCity, 80) ?? customer?.city ?? 'Mumbai';
  const shippingAddress = optStr(body.shippingAddress, 300) || customer?.address || shippingCity;
  if (!customerName) return null;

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
    }, 10048) + 1;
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
      id: `cust-${Date.now().toString(36)}`,
      name: customerName,
      email: customerEmail,
      phone: optStr(body.phone, 40) || '+91 98000 00000',
      city: shippingCity,
      address: shippingAddress,
      segment: 'New',
      ordersCount: 0,
      totalSpent: 0,
      favoriteScent: 'Warm Saffron & Haldi',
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
    shippingCity,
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
      id: `notif-${Date.now().toString(36)}`,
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
    id: existing?.id ?? `cust-${Date.now().toString(36)}`,
    name,
    email,
    phone: optStr(body.phone, 40) || existing?.phone || '+91 98000 00000',
    city: optStr(body.city, 80) || existing?.city || 'Mumbai',
    address: optStr(body.address, 300) || existing?.address || '',
    segment,
    ordersCount: existing?.ordersCount ?? 0,
    totalSpent: existing?.totalSpent ?? 0,
    favoriteScent: optStr(body.favoriteScent, 100) || existing?.favoriteScent || 'Warm Saffron & Haldi',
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
    id: existing?.id ?? `disc-${Date.now().toString(36)}`,
    code,
    description: optStr(body.description, 200) || existing?.description || `${code} offer`,
    type,
    value,
    minOrder,
    usageCount: existing?.usageCount ?? 0,
    usageLimit: usageLimit !== null ? Math.round(usageLimit) : null,
    active: typeof body.active === 'boolean' ? body.active : (existing?.active ?? true),
    expiresAt: optStr(body.expiresAt, 30) || existing?.expiresAt || '2027-01-31',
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
    id: existing?.id ?? `camp-${Date.now().toString(36)}`,
    title,
    channel,
    audience: optStr(body.audience, 80) || existing?.audience || 'All Customers',
    discountCode: typeof body.discountCode === 'string' && body.discountCode.trim() ? body.discountCode.trim().toUpperCase() : null,
    message: optStr(body.message, 400) || existing?.message || '',
    status,
    scheduledDate: optStr(body.scheduledDate, 30) || existing?.scheduledDate || new Date().toISOString().slice(0, 10),
    reach: existing?.reach ?? (status === 'Active' ? 1250 : 0),
    clicks: existing?.clicks ?? (status === 'Active' ? 210 : 0),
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

  const ticket: SupportTicket = {
    id: `TKT-${Math.floor(205 + Math.random() * 790)}`,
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
  return { filename: `prod_${slug}_${Date.now().toString(36)}.${ext}`, bytes };
}

export function saveAdminMedia(filename: string, bytes: Buffer): void {
  fs.mkdirSync(ADMIN_MEDIA_DIR, { recursive: true });
  const target = path.join(ADMIN_MEDIA_DIR, filename);
  const temp = `${target}.${process.pid}.tmp`;
  fs.writeFileSync(temp, bytes);
  fs.renameSync(temp, target);
}
