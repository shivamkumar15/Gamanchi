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

let catalog: Promise<ShopProduct[]> | null = null;

/** Live catalog straight from the Shopify storefront; no token needed. */
export function fetchCatalog(): Promise<ShopProduct[]> {
  catalog ??= fetch(`${STORE_URL}/collections/all/products.json?limit=250`)
    .then((res) => {
      if (!res.ok) throw new Error(`Shopify catalog ${res.status}`);
      return res.json() as Promise<{ products?: ShopifyProductJson[] }>;
    })
    .then((data) =>
      (data.products ?? []).flatMap((product) => {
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
      }),
    )
    .catch((err) => {
      catalog = null;
      throw err;
    });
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
