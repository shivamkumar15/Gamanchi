// Static storefront catalog served alongside Cashfree checkout.
export interface ShopProduct {
  variantId: string;
  title: string;
  price: number;
  compareAt: number | null;
  image: string | null;
  available: boolean;
}

export interface BundleMix {
  variantId: string;
  pack: 3 | 4;
  kesar: number;
  neem: number;
}

/** Every soap mix a customer can choose inside the 3-pack and 4-pack. */
export const BUNDLE_MIXES: readonly BundleMix[] = [
  { variantId: '47890000000001', pack: 3, kesar: 2, neem: 1 },
  { variantId: '47890000000003', pack: 3, kesar: 3, neem: 0 },
  { variantId: '47890000000004', pack: 3, kesar: 1, neem: 2 },
  { variantId: '47890000000005', pack: 3, kesar: 0, neem: 3 },
  { variantId: '47890000000002', pack: 4, kesar: 2, neem: 2 },
  { variantId: '47890000000006', pack: 4, kesar: 4, neem: 0 },
  { variantId: '47890000000007', pack: 4, kesar: 3, neem: 1 },
  { variantId: '47890000000008', pack: 4, kesar: 1, neem: 3 },
  { variantId: '47890000000009', pack: 4, kesar: 0, neem: 4 },
];

export function bundleMixLabel(mix: BundleMix): string {
  if (mix.neem === 0) return `${mix.kesar} \u00d7 Kesar Haldi Glow`;
  if (mix.kesar === 0) return `${mix.neem} \u00d7 Tulsi Neem Calm`;
  return `${mix.kesar} \u00d7 Kesar Haldi Glow + ${mix.neem} \u00d7 Tulsi Neem Calm`;
}

const PACK_PRICING = {
  3: { price: 499, compareAt: 897 },
  4: { price: 649, compareAt: 1196 },
} as const;

export const FALLBACK_CATALOG: readonly ShopProduct[] = [
  {
    variantId: '47852481413360',
    title: 'KESAR HALDI & NEEM CALM DUO | Pack of 2',
    price: 399,
    compareAt: 598,
    image: '/src/assets/images/editorial/gift-box.jpg',
    available: true,
  },
  ...BUNDLE_MIXES.map((mix) => ({
    variantId: mix.variantId,
    title: `${mix.pack === 3 ? 'TRIAL 3-PACK' : '4-PACK'} \u00b7 ${bundleMixLabel(mix)}`,
    price: PACK_PRICING[mix.pack].price,
    compareAt: PACK_PRICING[mix.pack].compareAt,
    image: '/src/assets/images/editorial/gift-box.jpg',
    available: true,
  })),
  {
    variantId: '47792332570864',
    title: 'KESAR HALDI GLOW | Pack of 1',
    price: 249,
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
    price: 249,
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

export const HANDLING_AND_OTHER_FEE = 26;

export function fetchCatalog(): Promise<ShopProduct[]> {
  return Promise.resolve([...FALLBACK_CATALOG]);
}

export function formatPrice(amount: number): string {
  return `Rs. ${amount.toLocaleString('en-IN')}`;
}
