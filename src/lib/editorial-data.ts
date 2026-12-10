import type { ResponsiveImageSources } from '../components/ResponsivePicture';
import heroKesar640Avif from '../assets/images/editorial/hero-kesar-640.avif';
import heroKesar960Avif from '../assets/images/editorial/hero-kesar-960.avif';
import heroKesar1280Avif from '../assets/images/editorial/hero-kesar-1280.avif';
import heroKesar640Webp from '../assets/images/editorial/hero-kesar-640.webp';
import heroKesar960Webp from '../assets/images/editorial/hero-kesar-960.webp';
import heroKesar from '../assets/images/editorial/hero-kesar.webp';

import heroNeem640Avif from '../assets/images/editorial/hero-neem-640.avif';
import heroNeem1280Avif from '../assets/images/editorial/hero-neem-1280.avif';
import heroNeem640Webp from '../assets/images/editorial/hero-neem-640.webp';
import heroNeem from '../assets/images/editorial/hero-neem.webp';

import soapKesar420Avif from '../assets/images/editorial/soap-kesar-haldi-glow-420.avif';
import soapKesar760Avif from '../assets/images/editorial/soap-kesar-haldi-glow-760.avif';
import soapKesar420Webp from '../assets/images/editorial/soap-kesar-haldi-glow-420.webp';
import soapKesar from '../assets/images/editorial/soap-kesar-haldi-glow.webp';

import soapNeem420Avif from '../assets/images/editorial/soap-tulsi-neem-calm-420.avif';
import soapNeem760Avif from '../assets/images/editorial/soap-tulsi-neem-calm-760.avif';
import soapNeem420Webp from '../assets/images/editorial/soap-tulsi-neem-calm-420.webp';
import soapNeem from '../assets/images/editorial/soap-tulsi-neem-calm.webp';

import storyCraft560Avif from '../assets/images/editorial/story-craft-560.avif';
import storyCraft960Avif from '../assets/images/editorial/story-craft-960.avif';
import storyCraft560Webp from '../assets/images/editorial/story-craft-560.webp';
import storyCraft from '../assets/images/editorial/story-craft.webp';

import darkBotanical640Avif from '../assets/images/editorial/dark-botanical-bg-640.avif';
import darkBotanical1200Avif from '../assets/images/editorial/dark-botanical-bg-1200.avif';
import darkBotanical640Webp from '../assets/images/editorial/dark-botanical-bg-640.webp';
import darkBotanicalBg from '../assets/images/editorial/dark-botanical-bg.webp';

import scentFresh from '../assets/images/editorial/scent-fresh.webp';
import scentFloral from '../assets/images/editorial/scent-floral.webp';
import scentWoody from '../assets/images/editorial/scent-woody.webp';
import scentWarm from '../assets/images/editorial/scent-warm.webp';

export const EDITORIAL_IMAGES = {
  heroKesar,
  heroNeem,
  soapKesar,
  soapNeem,
  storyCraft,
  darkBotanicalBg,
  scentFresh,
  scentFloral,
  scentWoody,
  scentWarm,
} as const;

export const RESPONSIVE_EDITORIAL_IMAGES = {
  heroKesar: {
    fallback: heroKesar,
    avifSrcSet: `${heroKesar640Avif} 640w, ${heroKesar960Avif} 960w, ${heroKesar1280Avif} 1280w`,
    webpSrcSet: `${heroKesar640Webp} 640w, ${heroKesar960Webp} 960w, ${heroKesar} 1280w`,
    sizes: '100vw',
    width: 1280,
    height: 714,
  } satisfies ResponsiveImageSources,
  heroNeem: {
    fallback: heroNeem,
    avifSrcSet: `${heroNeem640Avif} 640w, ${heroNeem1280Avif} 1280w`,
    webpSrcSet: `${heroNeem640Webp} 640w, ${heroNeem} 1280w`,
    sizes: '100vw',
    width: 1280,
    height: 714,
  } satisfies ResponsiveImageSources,
  soapKesar: {
    fallback: soapKesar,
    avifSrcSet: `${soapKesar420Avif} 420w, ${soapKesar760Avif} 760w`,
    webpSrcSet: `${soapKesar420Webp} 420w, ${soapKesar} 800w`,
    sizes: '(max-width: 860px) 46vw, 340px',
    width: 800,
    height: 534,
  } satisfies ResponsiveImageSources,
  soapNeem: {
    fallback: soapNeem,
    avifSrcSet: `${soapNeem420Avif} 420w, ${soapNeem760Avif} 760w`,
    webpSrcSet: `${soapNeem420Webp} 420w, ${soapNeem} 800w`,
    sizes: '(max-width: 860px) 46vw, 340px',
    width: 800,
    height: 534,
  } satisfies ResponsiveImageSources,
  storyCraft: {
    fallback: storyCraft,
    avifSrcSet: `${storyCraft560Avif} 560w, ${storyCraft960Avif} 960w`,
    webpSrcSet: `${storyCraft560Webp} 560w, ${storyCraft} 1000w`,
    sizes: '(max-width: 860px) 100vw, 50vw',
    width: 1000,
    height: 750,
  } satisfies ResponsiveImageSources,
  darkBotanicalBg: {
    fallback: darkBotanicalBg,
    avifSrcSet: `${darkBotanical640Avif} 640w, ${darkBotanical1200Avif} 1200w`,
    webpSrcSet: `${darkBotanical640Webp} 640w, ${darkBotanicalBg} 1200w`,
    sizes: '100vw',
    width: 1200,
    height: 670,
  } satisfies ResponsiveImageSources,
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
  responsiveImage: ResponsiveImageSources;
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
    responsiveImage: RESPONSIVE_EDITORIAL_IMAGES.heroKesar,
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
    responsiveImage: RESPONSIVE_EDITORIAL_IMAGES.heroNeem,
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
  responsiveImage: ResponsiveImageSources;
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
    responsiveImage: RESPONSIVE_EDITORIAL_IMAGES.soapKesar,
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
    responsiveImage: RESPONSIVE_EDITORIAL_IMAGES.soapNeem,
    alt: 'Gamanchi\u2019s Tulsi Neem Calm natural soap bar with tulsi, neem and red sandalwood',
    scentKey: 'fresh',
    notes: 'Holy basil, cooling neem leaf & red sandalwood.',
  },
];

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
