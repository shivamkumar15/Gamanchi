import type { AdminProduct, AdminStoreState, ProductCategory } from '../src/lib/admin-types';
import { FALLBACK_CATALOG } from '../src/lib/shopify';

export interface ShiprocketImage {
  src: string;
}

export interface ShiprocketVariant {
  id: number;
  title: string;
  price: string;
  compare_at_price: string | null;
  sku: string;
  quantity: number;
  created_at: string;
  updated_at: string;
  taxable: boolean;
  option_values: Record<string, string>;
  grams: number;
  image: ShiprocketImage;
  weight: number;
  weight_unit: 'g';
}

export interface ShiprocketProductOption {
  name: string;
  values: string[];
}

export interface ShiprocketProduct {
  id: number;
  title: string;
  body_html: string;
  vendor: string;
  product_type: string;
  created_at: string;
  handle: string;
  updated_at: string;
  tags: string;
  status: 'active' | 'draft';
  variants: ShiprocketVariant[];
  image: ShiprocketImage;
  options: ShiprocketProductOption[];
}

export interface ShiprocketCollection {
  id: number;
  updated_at: string;
  body_html: string;
  handle: string;
  image: ShiprocketImage;
  title: string;
  created_at: string;
}

interface InternalProductEntry {
  product: ShiprocketProduct;
  collectionHandles: string[];
}

interface CollectionDef {
  id: number;
  handle: string;
  title: string;
  bodyHtml: string;
  image: string;
  category?: ProductCategory;
}

const DEFAULT_CREATED_AT = '2025-07-18T10:00:00.000Z';
const DEFAULT_UPDATED_AT = '2026-12-04T09:15:00.000Z';

const COLLECTION_DEFS: readonly CollectionDef[] = [
  {
    id: 9100000001,
    handle: 'all-soaps',
    title: 'All Soaps',
    bodyHtml: '<p>Small-batch Indian botanical soaps handcrafted with pure saffron, turmeric, tulsi, and neem.</p>',
    image: '/src/assets/images/editorial/hero-kesar.jpg',
  },
  {
    id: 9100000002,
    handle: 'signature-bars',
    title: 'Signature Bars',
    bodyHtml: '<p>Our everyday botanical cleansing bars: Kesar Haldi Glow and Tulsi Neem Calm.</p>',
    image: '/src/assets/images/editorial/card-oat-haldi.jpg',
    category: 'Signature Bars',
  },
  {
    id: 9100000003,
    handle: 'gift-sets',
    title: 'Gift Sets & Combos',
    bodyHtml: '<p>Curated twin-bar sets pairing morning glow with evening herbal calm.</p>',
    image: '/src/assets/images/editorial/gift-box.jpg',
    category: 'Gift Sets',
  },
  {
    id: 9100000004,
    handle: 'botanical-scrubs',
    title: 'Botanical Scrubs',
    bodyHtml: '<p>Gentle exfoliating botanical bars and scrubs crafted in small batches.</p>',
    image: '/src/assets/images/editorial/story-craft.jpg',
    category: 'Botanical Scrubs',
  },
  {
    id: 9100000005,
    handle: 'limited-batch',
    title: 'Limited Batch',
    bodyHtml: '<p>Seasonal and limited-edition botanical soap releases.</p>',
    image: '/src/assets/images/editorial/hero-neem.jpg',
    category: 'Limited Batch',
  },
];

const CATEGORY_TO_HANDLE: Record<ProductCategory, string> = {
  'Signature Bars': 'signature-bars',
  'Gift Sets': 'gift-sets',
  'Botanical Scrubs': 'botanical-scrubs',
  'Limited Batch': 'limited-batch',
};

function toAbsoluteUrl(src: string, origin: string): string {
  if (/^https?:\/\//i.test(src)) return src;
  const cleanOrigin = origin.replace(/\/+$/, '');
  if (!cleanOrigin) return src;
  return `${cleanOrigin}${src.startsWith('/') ? src : `/${src}`}`;
}

function formatMoney(amount: number): string {
  return amount.toFixed(2);
}

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'product'
  );
}

/** Deterministic positive integer id safe for JSON long fields. */
function stableLongId(seed: string, base: number): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return base + (hash >>> 0);
}

function parsePackCount(pack: string): number {
  const match = pack.match(/(\d+)/);
  return match ? Math.max(1, Number(match[1])) : 1;
}

function findVariant(variantId: string) {
  const found = FALLBACK_CATALOG.find((item) => item.variantId === variantId);
  if (!found) throw new Error(`Missing catalog variant ${variantId}`);
  return found;
}

function buildCoreEntries(state: AdminStoreState, origin: string): InternalProductEntry[] {
  const kesarAdmin = state.products.find((p) => p.id === 'prod-kesar-haldi');
  const neemAdmin = state.products.find((p) => p.id === 'prod-neem-calm');

  const kesarStock = Math.max(0, Math.floor(kesarAdmin?.stock ?? 64));
  const neemStock = Math.max(0, Math.floor(neemAdmin?.stock ?? 52));

  const kh1 = findVariant('47792332570864');
  const kh2 = findVariant('47792159326448');
  const nc1 = findVariant('47803195523312');
  const nc2 = findVariant('47855262236912');
  const duo = findVariant('47852481413360');

  const kesarImage = toAbsoluteUrl(kesarAdmin?.image || kh1.image || '/src/assets/images/editorial/card-oat-haldi.jpg', origin);
  const neemImage = toAbsoluteUrl(neemAdmin?.image || nc1.image || '/src/assets/images/editorial/card-tulsi-neem.jpg', origin);
  const duoImage = toAbsoluteUrl(duo.image || '/src/assets/images/editorial/gift-box.jpg', origin);

  const kesarUpdated = kesarAdmin?.updatedAt || DEFAULT_UPDATED_AT;
  const neemUpdated = neemAdmin?.updatedAt || DEFAULT_UPDATED_AT;
  const duoUpdated = kesarUpdated > neemUpdated ? kesarUpdated : neemUpdated;

  const kesarEntry: InternalProductEntry = {
    collectionHandles: ['all-soaps', 'signature-bars'],
    product: {
      id: 8100000001,
      title: 'Kesar Haldi Glow',
      body_html:
        '<p>A brightening haldi-and-besan bathing bar handmade with Kashmiri saffron, turmeric, gram flour and sandalwood oil. 100% natural, chemical-free and suitable for all skin types.</p><p>Handmade in small batches. Each bar weighs approximately 100 g.</p>',
      vendor: "Gamanchi's",
      product_type: 'Soap',
      created_at: DEFAULT_CREATED_AT,
      handle: 'kesar-haldi-glow',
      updated_at: kesarUpdated,
      tags: 'soap, natural, handmade, botanical, saffron, turmeric',
      status: kesarAdmin?.status === 'Draft' ? 'draft' : 'active',
      image: { src: kesarImage },
      options: [{ name: 'Pack', values: ['Pack of 1', 'Pack of 2'] }],
      variants: [
        {
          id: Number(kh1.variantId),
          title: 'Pack of 1',
          price: formatMoney(kh1.price),
          compare_at_price: kh1.compareAt !== null ? formatMoney(kh1.compareAt) : null,
          sku: 'GAM-KH-01',
          quantity: kesarStock,
          created_at: DEFAULT_CREATED_AT,
          updated_at: kesarUpdated,
          taxable: true,
          option_values: { Pack: 'Pack of 1' },
          grams: 100,
          image: { src: kesarImage },
          weight: 100,
          weight_unit: 'g',
        },
        {
          id: Number(kh2.variantId),
          title: 'Pack of 2',
          price: formatMoney(kh2.price),
          compare_at_price: kh2.compareAt !== null ? formatMoney(kh2.compareAt) : null,
          sku: 'GAM-KH-02',
          quantity: Math.floor(kesarStock / 2),
          created_at: DEFAULT_CREATED_AT,
          updated_at: kesarUpdated,
          taxable: true,
          option_values: { Pack: 'Pack of 2' },
          grams: 200,
          image: { src: kesarImage },
          weight: 200,
          weight_unit: 'g',
        },
      ],
    },
  };

  const neemEntry: InternalProductEntry = {
    collectionHandles: ['all-soaps', 'signature-bars'],
    product: {
      id: 8100000002,
      title: 'Tulsi Neem Calm',
      body_html:
        '<p>A fresh, clarifying everyday bar with holy basil (tulsi), neem leaf and red sandalwood. 100% natural, suitable for all skin types.</p><p>Handmade in small batches. Each bar weighs approximately 100 g.</p>',
      vendor: "Gamanchi's",
      product_type: 'Soap',
      created_at: DEFAULT_CREATED_AT,
      handle: 'tulsi-neem-calm',
      updated_at: neemUpdated,
      tags: 'soap, natural, handmade, botanical, tulsi, neem',
      status: neemAdmin?.status === 'Draft' ? 'draft' : 'active',
      image: { src: neemImage },
      options: [{ name: 'Pack', values: ['Pack of 1', 'Pack of 2'] }],
      variants: [
        {
          id: Number(nc1.variantId),
          title: 'Pack of 1',
          price: formatMoney(nc1.price),
          compare_at_price: nc1.compareAt !== null ? formatMoney(nc1.compareAt) : null,
          sku: 'GAM-NC-01',
          quantity: neemStock,
          created_at: DEFAULT_CREATED_AT,
          updated_at: neemUpdated,
          taxable: true,
          option_values: { Pack: 'Pack of 1' },
          grams: 100,
          image: { src: neemImage },
          weight: 100,
          weight_unit: 'g',
        },
        {
          id: Number(nc2.variantId),
          title: 'Pack of 2',
          price: formatMoney(nc2.price),
          compare_at_price: nc2.compareAt !== null ? formatMoney(nc2.compareAt) : null,
          sku: 'GAM-NC-02',
          quantity: Math.floor(neemStock / 2),
          created_at: DEFAULT_CREATED_AT,
          updated_at: neemUpdated,
          taxable: true,
          option_values: { Pack: 'Pack of 2' },
          grams: 200,
          image: { src: neemImage },
          weight: 200,
          weight_unit: 'g',
        },
      ],
    },
  };

  const duoEntry: InternalProductEntry = {
    collectionHandles: ['all-soaps', 'gift-sets'],
    product: {
      id: 8100000003,
      title: 'Kesar Haldi & Neem Calm Duo',
      body_html:
        '<p>Both signature bars in one set — Kesar Haldi Glow and Tulsi Neem Calm. Morning glow meets evening calm, wrapped together.</p><p>Two handmade bars, approximately 100 g each.</p>',
      vendor: "Gamanchi's",
      product_type: 'Gift Set',
      created_at: DEFAULT_CREATED_AT,
      handle: 'kesar-haldi-neem-calm-duo',
      updated_at: duoUpdated,
      tags: 'soap, gift set, combo, natural, handmade',
      status: kesarAdmin?.status === 'Draft' || neemAdmin?.status === 'Draft' ? 'draft' : 'active',
      image: { src: duoImage },
      options: [{ name: 'Pack', values: ['Pack of 2'] }],
      variants: [
        {
          id: Number(duo.variantId),
          title: 'Pack of 2',
          price: formatMoney(duo.price),
          compare_at_price: duo.compareAt !== null ? formatMoney(duo.compareAt) : null,
          sku: 'GAM-COMBO-02',
          quantity: Math.min(kesarStock, neemStock),
          created_at: DEFAULT_CREATED_AT,
          updated_at: duoUpdated,
          taxable: true,
          option_values: { Pack: 'Pack of 2' },
          grams: 200,
          image: { src: duoImage },
          weight: 200,
          weight_unit: 'g',
        },
      ],
    },
  };

  return [kesarEntry, neemEntry, duoEntry];
}

function mapExtraAdminProduct(product: AdminProduct, origin: string, usedIds: Set<number>): InternalProductEntry {
  let prodId = stableLongId(`prod:${product.id}`, 8200000000);
  while (usedIds.has(prodId)) prodId += 1;
  usedIds.add(prodId);

  let variantId = stableLongId(`var:${product.id}:${product.sku}`, 48000000000000);
  while (usedIds.has(variantId)) variantId += 1;
  usedIds.add(variantId);

  const image = toAbsoluteUrl(product.image, origin);
  const packTitle = product.pack || 'Pack of 1';
  const grams = parsePackCount(packTitle) * 100;
  const updatedAt = product.updatedAt || DEFAULT_UPDATED_AT;
  const categoryHandle = CATEGORY_TO_HANDLE[product.category] ?? 'signature-bars';

  return {
    collectionHandles: ['all-soaps', categoryHandle],
    product: {
      id: prodId,
      title: product.name,
      body_html: `<p>${product.subtitle ? `${product.subtitle}. ` : ''}${product.scentNotes}</p>`,
      vendor: "Gamanchi's",
      product_type: product.category,
      created_at: DEFAULT_CREATED_AT,
      handle: slugify(product.name),
      updated_at: updatedAt,
      tags: `soap, natural, handmade, ${slugify(product.category)}`,
      status: product.status === 'Draft' ? 'draft' : 'active',
      image: { src: image },
      options: [{ name: 'Pack', values: [packTitle] }],
      variants: [
        {
          id: variantId,
          title: packTitle,
          price: formatMoney(product.price),
          compare_at_price: product.compareAtPrice !== null ? formatMoney(product.compareAtPrice) : null,
          sku: product.sku,
          quantity: Math.max(0, Math.floor(product.stock)),
          created_at: DEFAULT_CREATED_AT,
          updated_at: updatedAt,
          taxable: true,
          option_values: { Pack: packTitle },
          grams,
          image: { src: image },
          weight: grams,
          weight_unit: 'g',
        },
      ],
    },
  };
}

function buildEntries(state: AdminStoreState, origin: string): InternalProductEntry[] {
  const entries = buildCoreEntries(state, origin);
  const usedIds = new Set<number>();
  for (const entry of entries) {
    usedIds.add(entry.product.id);
    for (const v of entry.product.variants) usedIds.add(v.id);
  }
  for (const extra of state.products) {
    if (extra.id === 'prod-kesar-haldi' || extra.id === 'prod-neem-calm') continue;
    if (extra.status !== 'Active') continue;
    entries.push(mapExtraAdminProduct(extra, origin, usedIds));
  }
  return entries.filter((entry) => entry.product.status === 'active');
}

export function parseCatalogPagination(searchParams: URLSearchParams): { page: number; limit: number } {
  const rawPage = Number.parseInt(searchParams.get('page') ?? '1', 10);
  const rawLimit = Number.parseInt(searchParams.get('limit') ?? '100', 10);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;
  const limit = Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.min(250, rawLimit) : 100;
  return { page, limit };
}

function paginate<T>(items: T[], page: number, limit: number): { total: number; slice: T[] } {
  const start = (page - 1) * limit;
  return { total: items.length, slice: items.slice(start, start + limit) };
}

export function getShiprocketProducts(
  state: AdminStoreState,
  origin: string,
  options: { page?: number; limit?: number; collectionId?: string | null } = {},
): { data: { total: number; products: ShiprocketProduct[] } } {
  const page = options.page && options.page >= 1 ? options.page : 1;
  const limit = options.limit && options.limit >= 1 ? Math.min(250, options.limit) : 100;
  const entries = buildEntries(state, origin);

  let filtered = entries;
  if (options.collectionId && options.collectionId.trim()) {
    const query = options.collectionId.trim().toLowerCase();
    const matchedDef = COLLECTION_DEFS.find(
      (def) => String(def.id) === query || def.handle.toLowerCase() === query,
    );
    filtered = matchedDef
      ? entries.filter((entry) => entry.collectionHandles.includes(matchedDef.handle))
      : [];
  }

  const { total, slice } = paginate(
    filtered.map((entry) => entry.product),
    page,
    limit,
  );
  return { data: { total, products: slice } };
}

export function getShiprocketCollections(
  state: AdminStoreState,
  origin: string,
  options: { page?: number; limit?: number } = {},
): { data: { total: number; collections: ShiprocketCollection[] } } {
  const page = options.page && options.page >= 1 ? options.page : 1;
  const limit = options.limit && options.limit >= 1 ? Math.min(250, options.limit) : 100;
  const entries = buildEntries(state, origin);

  const activeCollections: ShiprocketCollection[] = COLLECTION_DEFS.filter((def) =>
    entries.some((entry) => entry.collectionHandles.includes(def.handle)),
  ).map((def) => {
    const matching = entries.filter((entry) => entry.collectionHandles.includes(def.handle));
    const latestUpdate = matching.reduce(
      (max, entry) => (entry.product.updated_at > max ? entry.product.updated_at : max),
      DEFAULT_UPDATED_AT,
    );
    return {
      id: def.id,
      updated_at: latestUpdate,
      body_html: def.bodyHtml,
      handle: def.handle,
      image: { src: toAbsoluteUrl(def.image, origin) },
      title: def.title,
      created_at: DEFAULT_CREATED_AT,
    };
  });

  const { total, slice } = paginate(activeCollections, page, limit);
  return { data: { total, collections: slice } };
}
