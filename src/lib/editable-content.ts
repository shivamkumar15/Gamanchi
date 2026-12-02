import {
  BRAND_INFO,
  INGREDIENT_IMAGES,
  INGREDIENT_LABELS,
  SOAP_IMAGES,
} from './emberleaf-data';

export const IMAGE_KEYS = [
  'logo',
  'soap_l',
  'soap_r',
  'i_haldi',
  'i_tulsi',
  'i_kesar',
  'i_sandal',
  'i_neem',
] as const;
export type ImageKey = (typeof IMAGE_KEYS)[number];

/** The subset of site content an admin can change without a rebuild. */
export interface EditableContent {
  brand: {
    tagline: string;
    story: string;
    email: string;
    supportEmail: string;
    phone: string;
    instagramUrl: string;
    youtubeUrl: string;
  };
  soaps: Record<
    'soap_l' | 'soap_r',
    { title: string; alt: string; price: number; regularPrice: number; pack: string }
  >;
  ingredientLabels: Record<keyof typeof INGREDIENT_LABELS, string>;
  images: Record<ImageKey, string>;
}

/** Also the seed for a fresh install and the fallback on static hosting. */
export const DEFAULT_CONTENT: EditableContent = {
  brand: {
    tagline: BRAND_INFO.tagline,
    story: BRAND_INFO.story,
    email: BRAND_INFO.email,
    supportEmail: BRAND_INFO.supportEmail,
    phone: BRAND_INFO.phone,
    instagramUrl: BRAND_INFO.instagramUrl,
    youtubeUrl: BRAND_INFO.youtubeUrl,
  },
  soaps: {
    soap_l: {
      title: SOAP_IMAGES.soap_l.title,
      alt: SOAP_IMAGES.soap_l.alt,
      price: SOAP_IMAGES.soap_l.price,
      regularPrice: SOAP_IMAGES.soap_l.regularPrice,
      pack: SOAP_IMAGES.soap_l.pack,
    },
    soap_r: {
      title: SOAP_IMAGES.soap_r.title,
      alt: SOAP_IMAGES.soap_r.alt,
      price: SOAP_IMAGES.soap_r.price,
      regularPrice: SOAP_IMAGES.soap_r.regularPrice,
      pack: SOAP_IMAGES.soap_r.pack,
    },
  },
  ingredientLabels: { ...INGREDIENT_LABELS },
  images: {
    logo: BRAND_INFO.logoSrc,
    soap_l: SOAP_IMAGES.soap_l.src,
    soap_r: SOAP_IMAGES.soap_r.src,
    i_haldi: INGREDIENT_IMAGES.i_haldi,
    i_tulsi: INGREDIENT_IMAGES.i_tulsi,
    i_kesar: INGREDIENT_IMAGES.i_kesar,
    i_sandal: INGREDIENT_IMAGES.i_sandal,
    i_neem: INGREDIENT_IMAGES.i_neem,
  },
};
