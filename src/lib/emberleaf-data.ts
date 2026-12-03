// Vite only rewrites absolute URLs it sees at build time; runtime strings need the base.
const withBase = (path: string) => `${import.meta.env?.BASE_URL ?? '/'}${path.replace(/^\//, '')}`;

export const COLORS = {
  ink: '#1f140d',
  head: '#8a5a2b',
  sky1: '#f6ede0',
  sky2: '#ecd9c2',
  field: '#dfc4a0',
  prod: '#f0e2ce',
  white: '#fbf6ee',
} as const;

export const RESULT_URLS = {
  ingr:
    'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261124_030133_951f1e52-743a-4384-8e3b-b48d09875864.png',
  tins:
    'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261124_030106_c6bd583e-b8e6-415e-97de-f03e46986ba5.png',
  funnel:
    'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261124_025837_8a2d9b71-23b2-4369-b282-6a9fc7da56df.png',
} as const;

export function proxyUrl(url: string, width: number): string {
  return `https://images.higgs.ai/?default=1&output=webp&url=${encodeURIComponent(url)}&w=${width}&q=85`;
}

export const ASSET_URLS = {
  ingr: proxyUrl(RESULT_URLS.ingr, 2048),
  tins: proxyUrl(RESULT_URLS.tins, 2048),
  funnel: proxyUrl(RESULT_URLS.funnel, 1440),
} as const;

export const LOCAL_STAGE_URLS = {
  drop: withBase('/assets/stage-drop.webp'),
  plinth: withBase('/assets/stage-plinth.webp'),
  funnel: withBase('/assets/stage-funnel.webp'),
} as const;

export const BRAND_INFO = {
  name: "GAMANCHI'S",
  tagline: '100% NATURAL SOAPS · ALL SKIN TYPES',
  story:
    'Inspired by age-old Indian rituals and remedies — pure, honest, chemical-free soaps crafted to preserve timeless skincare traditions.',
  logoSrc: withBase('/assets/gamanchis-logo-nav.png'),
  logoAspect: 579 / 326,
  websiteUrl: 'https://gamanchis.com/',
  contactUrl: 'https://gamanchis.com/pages/contact',
  instagramUrl: 'https://www.instagram.com/gamanchis_official',
  youtubeUrl: 'https://www.youtube.com/@Gamanchis',
  email: 'gamanchis15@gmail.com',
  supportEmail: 'gamanchi.soap@gmail.com',
  phone: '+91 76090 18771',
} as const;

export type SoapId = 'soap_l' | 'soap_r';

export const SOAP_IMAGES: Record<
  SoapId,
  {
    src: string;
    w: number;
    h: number;
    alt: string;
    title: string;
    price: number;
    regularPrice: number;
    pack: string;
    /** Shopify variant id; keep in sync with the store. */
    variantId: string;
  }
> = {
  soap_l: {
    src: withBase('/src/assets/images/soap_haldi_bar_3d_1795627426027.jpg'),
    w: 4,
    h: 3,
    alt: "Gamanchi's Kesar Haldi Glow botanical soap bar",
    title: 'KESAR HALDI GLOW',
    price: 199,
    regularPrice: 299,
    pack: 'Pack of 1',
    variantId: '47792332570864',
  },
  soap_r: {
    src: withBase('/src/assets/images/soap_neem_right_3d_1795627398560.jpg'),
    w: 4,
    h: 3,
    alt: "Gamanchi's Tulsi Neem Calm herbal soap bar",
    title: 'TULSI NEEM CALM',
    price: 199,
    regularPrice: 299,
    pack: 'Pack of 1',
    variantId: '47803195523312',
  },
};

export type IngredientId = 'i_haldi' | 'i_tulsi' | 'i_kesar' | 'i_sandal' | 'i_neem';
export type LabelId = 't_haldi' | 't_tulsi' | 't_kesar' | 't_sandal' | 't_neem';

export const INGREDIENT_IMAGES: Record<IngredientId, string> = {
  i_haldi: withBase('/src/assets/images/haldi_cutout_1795626511451.jpg'),
  i_tulsi: withBase('/src/assets/images/tulsi_cutout_1795626511782.jpg'),
  i_kesar: withBase('/src/assets/images/kesar_cutout_1795626512342.jpg'),
  i_sandal: withBase('/src/assets/images/red_sandalwood_cutout_1795626512873.jpg'),
  i_neem: withBase('/src/assets/images/neem_cutout_1795626513885.jpg'),
};

export const INGREDIENT_LABELS: Record<LabelId, string> = {
  t_haldi: 'HALDI',
  t_tulsi: 'TULSI',
  t_kesar: 'KESAR',
  t_sandal: 'RED SANDALWOOD',
  t_neem: 'NEEM',
};

export type SheetKey = 'ingr' | 'tins';

export const SHEET_DIMS: Record<SheetKey, { W: number; H: number }> = {
  ingr: { W: 2048, H: 1152 },
  tins: { W: 2048, H: 2048 },
};

export type SpriteId = 'drop' | 'p_l' | 'p_r';

export interface SpriteBox {
  id: SpriteId;
  sheet: SheetKey;
  x: number;
  y: number;
  w: number;
  h: number;
  flipX?: boolean;
}

export const SPRITES: Record<SpriteId, SpriteBox> = {
  drop: { id: 'drop', sheet: 'ingr', x: 1151, y: 633, w: 219, h: 355 },
  p_l: { id: 'p_l', sheet: 'tins', x: 1449, y: 1355, w: 502, h: 480 },
  p_r: { id: 'p_r', sheet: 'tins', x: 1449, y: 1355, w: 502, h: 480, flipX: true },
};

export const FUNNEL_CROP = {
  x: 622,
  y: 184,
  w: 1636,
  h: 2578,
  baseSize: 2880,
} as const;

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Exact solver for CSS cubic-bezier(0, 0, 0.58, 1) ease-out curve.
 */
export function easeOutFigma(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  let lo = 0;
  let hi = 1;
  let u = t;
  for (let i = 0; i < 16; i++) {
    const x = 1.74 * u * u - 0.74 * u * u * u;
    if (Math.abs(x - t) < 1e-6) break;
    if (x < t) lo = u;
    else hi = u;
    u = (lo + hi) * 0.5;
  }
  return 3 * u * u - 2 * u * u * u;
}
