import heroKesar from '../assets/images/editorial/hero-kesar.jpg';
import heroNeem from '../assets/images/editorial/hero-neem.jpg';
import kesarBox from '../assets/images/editorial/kesar-haldi-glow-box.png';
import neemBox from '../assets/images/editorial/tulsi-neem-calm-box.png';
import duoBox from '../assets/images/editorial/duo-box.jpg';
import storyCraft from '../assets/images/editorial/story-craft.jpg';
import darkBotanicalBg from '../assets/images/editorial/dark-botanical-bg.jpg';
import giftBox from '../assets/images/editorial/gift-box.jpg';
import scentFresh from '../assets/images/editorial/scent-fresh.jpg';
import scentFloral from '../assets/images/editorial/scent-floral.jpg';
import scentWoody from '../assets/images/editorial/scent-woody.jpg';
import scentWarm from '../assets/images/editorial/scent-warm.jpg';

export const EDITORIAL_IMAGES = {
  heroKesar,
  heroNeem,
  kesarBox,
  neemBox,
  duoBox,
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
    ctaHref: '#/shop',
  },
];

export interface EssentialBar {
  id: string;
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
    soapKey: 'soap_l',
    variantId: '47792332570864',
    title: 'Kesar Haldi',
    subtitle: 'Brightening · Gentle',
    pack: 'Pack of 1',
    price: 249,
    regularPrice: 299,
    image: kesarBox,
    alt: 'Gamanchi\u2019s Kesar Haldi Glow natural soap box with saffron, turmeric and jasmine',
    scentKey: 'warm',
    notes: 'Warm Kashmiri saffron, golden wild turmeric & soothing botanical oils.',
  },
  {
    id: 'neem-calm',
    soapKey: 'soap_r',
    variantId: '47803195523312',
    title: 'Neem Calm',
    subtitle: 'Fresh · Botanical',
    pack: 'Pack of 1',
    price: 249,
    regularPrice: 299,
    image: neemBox,
    alt: 'Gamanchi\u2019s Tulsi Neem Calm natural soap box with tulsi and neem leaves',
    scentKey: 'fresh',
    notes: 'Crisp crushed holy basil, cooling neem leaf & morning dew clarity.',
  },
];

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
}

export const BUNDLES: readonly BundleOffer[] = [
  {
    variantId: '47852481413360',
    name: 'The Duo',
    title: 'Kesar Haldi & Neem Calm Duo',
    subtitle: 'One of each · 2 bars',
    pack: 'Pack of 2',
    price: 399,
    regularPrice: 498,
    image: duoBox,
    alt: "Gamanchi's Kesar Haldi Glow and Tulsi Neem Calm soap boxes together",
    notes: 'Morning glow meets evening calm — both handcrafted bars curated together.',
  },
  {
    variantId: '47890000000001',
    name: 'Trial 3-Pack',
    title: 'Trial 3-Pack',
    subtitle: 'Three signature bars · best value start',
    pack: 'Pack of 3',
    price: 499,
    regularPrice: 747,
    image: duoBox,
    alt: "Trial 3-pack of Gamanchi's natural soap boxes",
    notes: 'Our best-loved introduction: three handcrafted bars at one easy price.',
    hero: true,
  },
  {
    variantId: '47890000000002',
    name: '4-Pack',
    title: '4-Pack',
    subtitle: 'Two of each · 4 bars',
    pack: 'Pack of 4',
    price: 649,
    regularPrice: 996,
    image: duoBox,
    alt: "4-pack of Gamanchi's Kesar Haldi Glow and Tulsi Neem Calm soap boxes",
    notes: 'Stock the shelf: two Kesar Haldi and two Neem Calm bars.',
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
    botanicals: 'White Jasmine & Saffron Petal',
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
      { id: 'spice', label: 'Warm Saffron & Wild Turmeric', detail: 'Earthy, golden, comforting warmth', tag: 'kesar' },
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
