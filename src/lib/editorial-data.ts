import { BUNDLE_MIXES, bundleMixLabel } from './shopify';
import heroKesar from '../assets/images/editorial/hero-kesar.webp';
import heroNeem from '../assets/images/editorial/hero-neem.webp';
import soapKesar from '../assets/images/editorial/soap-kesar-haldi-glow.webp';
import soapNeem from '../assets/images/editorial/soap-tulsi-neem-calm.webp';
import duoBox from '../assets/images/editorial/duo-box.webp';
import duoGlow from '../assets/images/editorial/duo-glow.webp';
import storyCraft from '../assets/images/editorial/story-craft.webp';
import darkBotanicalBg from '../assets/images/editorial/dark-botanical-bg.webp';
import giftBox from '../assets/images/editorial/gift-box.webp';
import scentFresh from '../assets/images/editorial/scent-fresh.webp';
import scentFloral from '../assets/images/editorial/scent-floral.webp';
import scentWoody from '../assets/images/editorial/scent-woody.webp';
import scentWarm from '../assets/images/editorial/scent-warm.webp';

export const EDITORIAL_IMAGES = {
  heroKesar,
  heroNeem,
  soapKesar,
  soapNeem,
  duoBox,
  duoGlow,
  storyCraft,
  darkBotanicalBg,
  giftBox,
  scentFresh,
  scentFloral,
  scentWoody,
  scentWarm,
} as const;

export interface HeroSlide {
  id: string;
  eyebrow: string;
  titleLine1: string;
  titlePrefix2: string;
  titleItalic2: string;
  titleSuffix2: string;
  lead: string;
  image: string;
  alt: string;
  ctaLabel: string;
  ctaHref: string;
}

export const HERO_SLIDES: readonly HeroSlide[] = [
  {
    id: 'kesar-haldi',
    eyebrow: 'A BETTER KIND OF EVERYDAY',
    titleLine1: 'A little ritual.',
    titlePrefix2: 'A ',
    titleItalic2: 'softer',
    titleSuffix2: ' world.',
    lead: 'Thoughtfully crafted Kesar Haldi and Neem Calm soaps made to turn everyday cleansing into a moment worth slowing down for.',
    image: heroKesar,
    alt: "Gamanchi's Kesar Haldi botanical soap bars on travertine stone with saffron threads and white jasmine",
    ctaLabel: 'DISCOVER THE COLLECTION',
    ctaHref: '#/shop',
  },
  {
    id: 'neem-calm',
    eyebrow: 'PURE INDIAN BOTANICALS',
    titleLine1: 'Rooted in leaf.',
    titlePrefix2: 'Calm ',
    titleItalic2: 'for skin.',
    titleSuffix2: '',
    lead: 'Small-batch Neem Calm infused with sacred Tulsi and cooling Neem leaf to soothe, clarify, and restore daily balance.',
    image: heroNeem,
    alt: "Gamanchi's Neem Calm herbal soap bars on travertine stone with fresh tulsi and neem leaves",
    ctaLabel: 'EXPLORE NEEM CALM',
    ctaHref: '#/soap/tulsi-neem-calm',
  },
];

export interface EssentialBar {
  id: string;
  slug: string;
  soapKey: 'soap_l' | 'soap_r';
  variantId: string;
  title: string;
  subtitle: string;
  pack: string;
  price: number;
  regularPrice: number;
  image: string;
  alt: string;
  scentKey: 'warm' | 'fresh';
  notes: string;
}

export const ESSENTIAL_BARS: readonly EssentialBar[] = [
  {
    id: 'kesar-haldi',
    slug: 'kesar-haldi-glow',
    soapKey: 'soap_l',
    variantId: '47792332570864',
    title: 'Kesar Haldi',
    subtitle: 'Brightening · Gentle',
    pack: 'Pack of 1',
    price: 249,
    regularPrice: 299,
    image: soapKesar,
    alt: 'Gamanchi\u2019s Kesar Haldi Glow natural soap bar with saffron, turmeric and gram flour',
    scentKey: 'warm',
    notes: 'Kashmiri saffron, turmeric, gram flour & sandalwood oil.',
  },
  {
    id: 'neem-calm',
    slug: 'tulsi-neem-calm',
    soapKey: 'soap_r',
    variantId: '47803195523312',
    title: 'Neem Calm',
    subtitle: 'Fresh · Botanical',
    pack: 'Pack of 1',
    price: 249,
    regularPrice: 299,
    image: soapNeem,
    alt: 'Gamanchi\u2019s Tulsi Neem Calm natural soap bar with tulsi, neem and red sandalwood',
    scentKey: 'fresh',
    notes: 'Holy basil, cooling neem leaf & red sandalwood.',
  },
];

export interface SoapDetail {
  slug: string;
  soapKey: 'soap_l' | 'soap_r';
  name: string;
  tagline: string;
  weight: string;
  image: string;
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
    weight: '100 g / 3.53 oz',
    image: soapKesar,
    alt: "Gamanchi's Kesar Haldi Glow natural soap bar with saffron, turmeric, gram flour and sandalwood oil",
    variantId: '47792332570864',
    about:
      'Inspired by the age-old Indian bathing ritual, this handcrafted soap brings together the goodness of Kesar, Haldi and Besan. A thoughtful blend of traditional ingredients that gently cleanses your skin, leaving it feeling soft, refreshed and naturally radiant.',
    benefits: [
      'Brightens the look of dull, uneven skin',
      'Gram flour gently smooths and softens',
      'Leaves skin nourished, not stripped',
      'Gentle enough for everyday bathing',
    ],
    ingredients: [
      'Besan',
      'Kesar (saffron)',
      'Haldi (turmeric)',
      'Sandalwood oil',
      'Vegetable soap base',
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
    weight: '100 g / 3.53 oz',
    image: soapNeem,
    alt: "Gamanchi's Tulsi Neem Calm natural soap bar with tulsi, neem and red sandalwood",
    variantId: '47803195523312',
    about:
      'Inspired by the age-old wisdom of Indian bathing rituals, Tulsi Neem Calm brings together the goodness of Tulsi, Neem and Red Sandalwood. This thoughtfully crafted bathing bar gently cleanses the skin, leaving it feeling refreshed, soft and cared for. A blend of traditional ingredients that brings the essence of nature into your everyday bathing ritual.',
    benefits: [
      'Clarifies blemish-prone and oily skin',
      'Soothes irritation with cooling neem',
      'Balances without over-drying',
      'A clean, green herbal scent',
    ],
    ingredients: [
      'Tulsi',
      'Neem',
      'Glycerin',
      'Aloe vera',
      'Vitamin E',
      'Fragrance',
      'Sandalwood',
      'Soap base',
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
    alt: "4-pack of Gamanchi's Kesar Haldi Glow and Tulsi Neem Calm soaps",
    notes: 'Stock the shelf: four bars, two of each by default.',
    mixes: mixOptions(4),
  },
];

export const COMBO_OFFER = BUNDLES[0];

export interface ScentNode {
  key: 'fresh' | 'floral' | 'woody' | 'warm';
  label: string;
  image: string;
  botanicals: string;
  recommendedTitle: string;
  variantId: string;
}

export const SCENT_NODES: readonly ScentNode[] = [
  {
    key: 'fresh',
    label: 'Fresh',
    image: scentFresh,
    botanicals: 'Crushed Tulsi & Cool Neem Leaf',
    recommendedTitle: 'Neem Calm',
    variantId: '47803195523312',
  },
  {
    key: 'floral',
    label: 'Floral',
    image: scentFloral,
    botanicals: 'Saffron & Warm Sandalwood',
    recommendedTitle: 'Kesar Haldi',
    variantId: '47792332570864',
  },
  {
    key: 'woody',
    label: 'Woody',
    image: scentWoody,
    botanicals: 'Red Sandalwood & Herbal Bark',
    recommendedTitle: 'Neem Calm',
    variantId: '47803195523312',
  },
  {
    key: 'warm',
    label: 'Warm',
    image: scentWarm,
    botanicals: 'Wild Haldi Root & Kashmiri Kesar',
    recommendedTitle: 'Kesar Haldi',
    variantId: '47792332570864',
  },
];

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
