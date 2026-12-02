export const STORE_URL = 'https://gamanchis.com';

export interface ShopProduct {
  variantId: string;
  title: string;
  price: number;
  compareAt: number | null;
  image: string | null;
  available: boolean;
}

interface ShopifyProductJson {
  title: string;
  images?: Array<{ src?: string }>;
  variants?: Array<{
    id: number;
    price: string;
    compare_at_price: string | null;
    available: boolean;
  }>;
}

export const FALLBACK_CATALOG: readonly ShopProduct[] = [
  {
    variantId: '47852481413360',
    title: 'KESAR HALDI & NEEM CALM COMBO | Pack of 2',
    price: 349,
    compareAt: 600,
    image:
      'https://cdn.shopify.com/s/files/1/0776/6563/2496/files/6B75FF5D-4FF6-46F4-990B-51086851B22B.jpg?v=1753431450',
    available: true,
  },
  {
    variantId: '47792332570864',
    title: 'KESAR HALDI GLOW | Pack of 1',
    price: 199,
    compareAt: 299,
    image:
      'https://cdn.shopify.com/s/files/1/0776/6563/2496/files/WhatsApp_Image_2025-07-18_at_4.39.30_PM.jpg?v=1752837050',
    available: true,
  },
  {
    variantId: '47792159326448',
    title: 'KESAR HALDI GLOW | Pack of 2',
    price: 349,
    compareAt: 600,
    image:
      'https://cdn.shopify.com/s/files/1/0776/6563/2496/files/WhatsApp_Image_2025-07-18_at_4.39.30_PM.jpg?v=1752837050',
    available: true,
  },
  {
    variantId: '47803195523312',
    title: 'TULSI NEEM CALM | Pack of 1',
    price: 199,
    compareAt: 299,
    image:
      'https://cdn.shopify.com/s/files/1/0776/6563/2496/files/ChatGPT_Image_Jul_17_2025_06_05_27_PM.png?v=1752835237',
    available: true,
  },
  {
    variantId: '47855262236912',
    title: 'TULSI NEEM CALM | Pack of 2',
    price: 349,
    compareAt: 600,
    image:
      'https://cdn.shopify.com/s/files/1/0776/6563/2496/files/ChatGPT_Image_Jul_17_2025_06_05_27_PM.png?v=1752835237',
    available: true,
  },
];

let catalog: Promise<ShopProduct[]> | null = null;

function parseProducts(data: { products?: ShopifyProductJson[] }): ShopProduct[] {
  return (data.products ?? []).flatMap((product) => {
    // shortcut: first variant only, add a variant picker when a product has options
    const variant = product.variants?.[0];
    const price = variant ? Number(variant.price) : NaN;
    if (!variant || !Number.isFinite(price)) return [];
    const compareAt = variant.compare_at_price ? Number(variant.compare_at_price) : NaN;
    return [
      {
        variantId: String(variant.id),
        title: product.title,
        price,
        compareAt: Number.isFinite(compareAt) && compareAt > price ? compareAt : null,
        image: product.images?.[0]?.src ?? null,
        available: variant.available,
      },
    ];
  });
}

async function fetchJsonWithTimeout(url: string, timeoutMs: number): Promise<{ products?: ShopifyProductJson[] }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`Shopify catalog ${res.status}`);
    return (await res.json()) as { products?: ShopifyProductJson[] };
  } finally {
    clearTimeout(timer);
  }
}

/** Live catalog via our API proxy when available, falling back to direct/static catalog. */
export function fetchCatalog(): Promise<ShopProduct[]> {
  catalog ??= fetchJsonWithTimeout('/api/catalog', 3500)
    .then(parseProducts)
    .catch(() =>
      fetchJsonWithTimeout(`${STORE_URL}/collections/all/products.json?limit=250`, 3500).then(parseProducts),
    )
    .then((items) => (items.length > 0 ? items : [...FALLBACK_CATALOG]))
    .catch(() => [...FALLBACK_CATALOG]);
  return catalog;
}

/** Shopify cart permalink: the checkout reads live prices, stock and applies Cashfree. */
export function checkoutUrl(items: ReadonlyArray<{ variantId: string; qty: number }>): string {
  const lines = items
    .filter((item) => /^\d+$/.test(item.variantId) && Number.isInteger(item.qty) && item.qty > 0)
    .map((item) => `${item.variantId}:${Math.min(item.qty, 99)}`);
  return `${STORE_URL}/cart/${lines.join(',')}`;
}

export function formatPrice(amount: number): string {
  return `Rs. ${amount.toLocaleString('en-IN')}`;
}
