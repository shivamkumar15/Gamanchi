import type { ResponsiveImageSources } from '../components/ResponsivePicture';
import { BUNDLE_MIXES, bundleMixLabel } from './shopify';
import { EDITORIAL_IMAGES, RESPONSIVE_EDITORIAL_IMAGES } from './editorial-data';

import duoBox420Avif from '../assets/images/editorial/duo-box-420.avif';
import duoBox720Avif from '../assets/images/editorial/duo-box-720.avif';
import duoBox420Webp from '../assets/images/editorial/duo-box-420.webp';
import duoBox from '../assets/images/editorial/duo-box.webp';

import duoGlow420Avif from '../assets/images/editorial/duo-glow-420.avif';
import duoGlow720Avif from '../assets/images/editorial/duo-glow-720.avif';
import duoGlow420Webp from '../assets/images/editorial/duo-glow-420.webp';
import duoGlow from '../assets/images/editorial/duo-glow.webp';

export const BUNDLE_IMAGES = {
  duoBox: {
    fallback: duoBox,
    avifSrcSet: `${duoBox420Avif} 420w, ${duoBox720Avif} 720w`,
    webpSrcSet: `${duoBox420Webp} 420w, ${duoBox} 720w`,
    sizes: '(max-width: 860px) 84vw, 320px',
    width: 720,
    height: 720,
  } satisfies ResponsiveImageSources,
  duoGlow: {
    fallback: duoGlow,
    avifSrcSet: `${duoGlow420Avif} 420w, ${duoGlow720Avif} 720w`,
    webpSrcSet: `${duoGlow420Webp} 420w, ${duoGlow} 720w`,
    sizes: '(max-width: 860px) 84vw, 320px',
    width: 720,
    height: 720,
  } satisfies ResponsiveImageSources,
} as const;

export interface SoapDetail {
  slug: string;
  soapKey: 'soap_l' | 'soap_r';
  name: string;
  tagline: string;
  weight: string;
  image: string;
  responsiveImage: ResponsiveImageSources;
  alt: string;
  variantId: string;
  about: string;
  benefits: readonly string[];
  ingredients: readonly string[];
  howToUse: readonly string[];
  shipping: readonly string[];
}

export const SOAP_DETAILS: readonly SoapDetail[] = [
  {
    slug: 'kesar-haldi-glow',
    soapKey: 'soap_l',
    name: 'Kesar Haldi Glow',
    tagline: 'Brightening · Warm Saffron',
    weight: '100 g',
    image: EDITORIAL_IMAGES.soapKesar,
    responsiveImage: RESPONSIVE_EDITORIAL_IMAGES.soapKesar,
    alt: "Gamanchi's Kesar Haldi Glow natural soap bar with saffron, turmeric, gram flour and sandalwood oil",
    variantId: '47792332570864',
    about:
      'A haldi-and-besan bathing ritual pressed into a bar. Kashmiri saffron, turmeric and gram flour come together with sandalwood oil to soften the skin and leave a warm golden glow behind.',
    benefits: [
      'Brightens the look of dull, uneven skin',
      'Gram flour gently smooths and softens',
      'Leaves skin nourished, not stripped',
      'Gentle enough for everyday bathing',
    ],
    ingredients: [
      'Saponified plant oils',
      'Kashmiri saffron (kesar)',
      'Turmeric (haldi)',
      'Gram flour (besan)',
      'Sandalwood oil',
    ],
    howToUse: [
      'Lather the bar on wet skin.',
      'Rinse well with water.',
      'Let the bar dry between uses.',
    ],
    shipping: [
      'Dispatched within 1–2 working days via Shiprocket.',
      'Free shipping on orders above ₹699.',
      'Returns accepted within 7 days for unopened bars.',
    ],
  },
  {
    slug: 'tulsi-neem-calm',
    soapKey: 'soap_r',
    name: 'Tulsi Neem Calm',
    tagline: 'Fresh · Botanical Clarity',
    weight: '100 g',
    image: EDITORIAL_IMAGES.soapNeem,
    responsiveImage: RESPONSIVE_EDITORIAL_IMAGES.soapNeem,
    alt: "Gamanchi's Tulsi Neem Calm natural soap bar with tulsi, neem and red sandalwood",
    variantId: '47803195523312',
    about:
      'An everyday bathing bar with tulsi, neem and red sandalwood. Fresh and herbal rather than sharp, it cleanses gently and leaves skin feeling calm and clean.',
    benefits: [
      'Clarifies blemish-prone and oily skin',
      'Soothes irritation with cooling neem',
      'Balances without over-drying',
      'A clean, green herbal scent',
    ],
    ingredients: [
      'Saponified plant oils',
      'Holy basil (tulsi) leaf',
      'Neem leaf',
      'Red sandalwood',
    ],
    howToUse: [
      'Lather the bar on wet skin.',
      'Rinse well with water.',
      'Let the bar dry between uses.',
    ],
    shipping: [
      'Dispatched within 1–2 working days via Shiprocket.',
      'Free shipping on orders above ₹699.',
      'Returns accepted within 7 days for unopened bars.',
    ],
  },
];

export function findSoapDetail(slug: string): SoapDetail | undefined {
  return SOAP_DETAILS.find((soap) => soap.slug === slug);
}

export interface BundleOffer {
  variantId: string;
  name: string;
  title: string;
  subtitle: string;
  pack: string;
  price: number;
  regularPrice: number;
  image: string;
  responsiveImage: ResponsiveImageSources;
  alt: string;
  notes: string;
  hero?: boolean;
  mixes?: Array<{ variantId: string; label: string; kesar: number; neem: number }>;
}

const mixOptions = (pack: 3 | 4) =>
  BUNDLE_MIXES.filter((mix) => mix.pack === pack).map((mix) => ({
    variantId: mix.variantId,
    label: bundleMixLabel(mix),
    kesar: mix.kesar,
    neem: mix.neem,
  }));

export const BUNDLES: readonly BundleOffer[] = [
  {
    variantId: '47852481413360',
    name: 'The Duo',
    title: 'Kesar Haldi & Neem Calm Duo',
    subtitle: 'One of each · 2 bars',
    pack: 'Pack of 2',
    price: 399,
    regularPrice: 598,
    image: duoGlow,
    responsiveImage: BUNDLE_IMAGES.duoGlow,
    alt: "Gamanchi's Tulsi Neem Calm and Kesar Haldi Glow natural soaps together",
    notes: 'Morning glow meets evening calm — both handcrafted bars curated together.',
  },
  {
    variantId: '47890000000001',
    name: 'Trial 3-Pack',
    title: 'Trial 3-Pack',
    subtitle: 'Pick any 3 bars · best value start',
    pack: 'Pack of 3',
    price: 499,
    regularPrice: 897,
    image: duoBox,
    responsiveImage: BUNDLE_IMAGES.duoBox,
    alt: "Trial 3-pack of Gamanchi's natural soaps",
    notes: 'Our best-loved introduction: three handcrafted bars, your mix.',
    hero: true,
    mixes: mixOptions(3),
  },
  {
    variantId: '47890000000002',
    name: '4-Pack',
    title: '4-Pack',
    subtitle: 'Pick any 4 bars · 2 of each shown',
    pack: 'Pack of 4',
    price: 649,
    regularPrice: 1196,
    image: duoBox,
    responsiveImage: BUNDLE_IMAGES.duoBox,
    alt: "4-pack of Gamanchi's Kesar Haldi Glow and Tulsi Neem Calm soaps",
    notes: 'Stock the shelf: four bars, two of each by default.',
    mixes: mixOptions(4),
  },
];

export const COMBO_OFFER = BUNDLES[0];

export interface QuizStep {
  question: string;
  subtitle: string;
  options: Array<{
    id: string;
    label: string;
    detail: string;
    tag: 'kesar' | 'neem' | 'combo';
  }>;
}

export const QUIZ_STEPS: readonly QuizStep[] = [
  {
    question: 'What does your skin crave most right now?',
    subtitle: 'Step 1 of 3 · Skin Needs',
    options: [
      { id: 'glow', label: 'Warm radiance & even tone', detail: 'Dull, dry or sun-tired skin', tag: 'kesar' },
      { id: 'calm', label: 'Clarity & gentle balance', detail: 'Blemish-prone, oily or sensitive skin', tag: 'neem' },
      { id: 'both', label: 'Both morning glow & evening calm', detail: 'All skin types seeking the complete duo', tag: 'combo' },
    ],
  },
  {
    question: 'Which botanical aroma feels like home?',
    subtitle: 'Step 2 of 3 · Scent Mood',
    options: [
      { id: 'spice', label: 'Warm Saffron & Turmeric', detail: 'Earthy, golden, comforting warmth', tag: 'kesar' },
      { id: 'leaf', label: 'Crisp Tulsi & Garden Neem', detail: 'Fresh, green, cooling clarity', tag: 'neem' },
      { id: 'duo', label: 'Golden Glow + Herbal Calm', detail: 'Alternating rituals from day to night', tag: 'combo' },
    ],
  },
  {
    question: 'When do you linger longest in your ritual?',
    subtitle: 'Step 3 of 3 · Daily Moment',
    options: [
      { id: 'morning', label: 'Bright morning awakening', detail: 'Energizing saffron warmth to start the day', tag: 'kesar' },
      { id: 'evening', label: 'Quiet evening unwind', detail: 'Soothing neem calm to wash away the day', tag: 'neem' },
      { id: 'gift', label: 'Curating a duo or thoughtful gift', detail: 'Both signature bars packaged together', tag: 'combo' },
    ],
  },
];
