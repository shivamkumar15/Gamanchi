// Static storefront catalog served alongside Cashfree checkout.
export interface ShopProduct {
  variantId: string;
  title: string;
  price: number;
  compareAt: number | null;
  image: string | null;
  available: boolean;
}

export const FALLBACK_CATALOG: readonly ShopProduct[] = [
  {
    variantId: '47852481413360',
    title: 'KESAR HALDI & NEEM CALM DUO | Pack of 2',
    price: 399,
    compareAt: 498,
    image: '/src/assets/images/editorial/gift-box.jpg',
    available: true,
  },
  {
    variantId: '47890000000001',
    title: 'TRIAL 3-PACK | Pack of 3',
    price: 499,
    compareAt: 747,
    image: '/src/assets/images/editorial/gift-box.jpg',
    available: true,
  },
  {
    variantId: '47890000000002',
    title: 'A-PACK | Pack of 4',
    price: 649,
    compareAt: 996,
    image: '/src/assets/images/editorial/gift-box.jpg',
    available: true,
  },
  {
    variantId: '47792332570864',
    title: 'KESAR HALDI GLOW | Pack of 1',
    price: 199,
    compareAt: 299,
    image: '/src/assets/images/editorial/card-oat-haldi.jpg',
    available: true,
  },
  {
    variantId: '47792159326448',
    title: 'KESAR HALDI GLOW | Pack of 2',
    price: 349,
    compareAt: 600,
    image: '/src/assets/images/editorial/card-oat-haldi.jpg',
    available: true,
  },
  {
    variantId: '47803195523312',
    title: 'TULSI NEEM CALM | Pack of 1',
    price: 199,
    compareAt: 299,
    image: '/src/assets/images/editorial/card-tulsi-neem.jpg',
    available: true,
  },
  {
    variantId: '47855262236912',
    title: 'TULSI NEEM CALM | Pack of 2',
    price: 349,
    compareAt: 600,
    image: '/src/assets/images/editorial/card-tulsi-neem.jpg',
    available: true,
  },
];

export function fetchCatalog(): Promise<ShopProduct[]> {
  return Promise.resolve([...FALLBACK_CATALOG]);
}

export function formatPrice(amount: number): string {
  return `Rs. ${amount.toLocaleString('en-IN')}`;
}
