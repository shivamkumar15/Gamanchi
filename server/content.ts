import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_CONTENT,
  type EditableContent,
  IMAGE_KEYS,
  type ImageKey,
} from '../src/lib/editable-content';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'content.json');
export const MEDIA_DIR = path.join(DATA_DIR, 'media');
const MIME_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
};

const text = (value: unknown, max: number) =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= max;
const url = (value: unknown) => text(value, 500) && /^https?:\/\//i.test(value as string);
const price = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1_000_000;
const imageUrl = (value: unknown) =>
  text(value, 500) && (/^https?:\/\//i.test(value as string) || /^\/[A-Za-z0-9][\w/.-]*$/.test(value as string));

/** Returns the file extension and decoded bytes, or null for an invalid upload. */
export function parseUpload(raw: unknown): { key: ImageKey; ext: string; bytes: Buffer } | null {
  if (!raw || typeof raw !== 'object') return null;
  const { key, dataUrl } = raw as Record<string, unknown>;
  if (typeof key !== 'string' || !IMAGE_KEYS.includes(key as ImageKey)) return null;
  if (typeof dataUrl !== 'string' || dataUrl.length > 7_000_000) return null;
  const match = /^data:(image\/(?:jpeg|png|webp|gif|avif));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) return null;
  const bytes = Buffer.from(match[2], 'base64');
  if (bytes.length === 0 || bytes.length > 5_000_000) return null;
  return { key: key as ImageKey, ext: MIME_EXT[match[1]], bytes };
}

export function mediaName(key: ImageKey, ext: string): string {
  return `${key}.${ext}`;
}

export function saveMedia(name: string, bytes: Buffer): void {
  fs.mkdirSync(MEDIA_DIR, { recursive: true });
  const target = path.join(MEDIA_DIR, name);
  const temp = `${target}.${process.pid}.tmp`;
  fs.writeFileSync(temp, bytes);
  fs.renameSync(temp, target);
}

/** Rejects anything the editor did not deliberately set, before it reaches disk. */
export function parseContent(raw: unknown): EditableContent | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, unknown>;
  const brand = value.brand as Record<string, unknown> | undefined;
  const soaps = value.soaps as Record<string, unknown> | undefined;
  const labels = value.ingredientLabels as Record<string, unknown> | undefined;
  const images = value.images as Record<string, unknown> | undefined;
  if (!brand || !soaps || !labels || !images) return null;

  const soapKeys = ['soap_l', 'soap_r'] as const;
  const labelKeys = Object.keys(DEFAULT_CONTENT.ingredientLabels) as Array<
    keyof EditableContent['ingredientLabels']
  >;
  const brandKeys = Object.keys(DEFAULT_CONTENT.brand) as Array<keyof EditableContent['brand']>;

  for (const key of brandKeys) {
    const check = key === 'email' || key === 'supportEmail' ? text : key.endsWith('Url') ? url : text;
    if (!check(brand[key], 2000)) return null;
  }
  if (!/^\S+@\S+\.\S+$/.test(brand.email as string)) return null;
  if (!/^\S+@\S+\.\S+$/.test(brand.supportEmail as string)) return null;

  const parsedSoaps: EditableContent['soaps'] = { ...DEFAULT_CONTENT.soaps };
  for (const key of soapKeys) {
    const soap = soaps[key] as Record<string, unknown> | undefined;
    if (!soap || !text(soap.title, 200) || !text(soap.alt, 300) || !text(soap.pack, 100)) return null;
    if (!price(soap.price) || !price(soap.regularPrice)) return null;
    parsedSoaps[key] = {
      title: soap.title as string,
      alt: soap.alt as string,
      price: soap.price as number,
      regularPrice: soap.regularPrice as number,
      pack: soap.pack as string,
    };
  }

  const parsedLabels = { ...DEFAULT_CONTENT.ingredientLabels };
  for (const key of labelKeys) {
    if (!text(labels[key], 100)) return null;
    parsedLabels[key] = labels[key] as string;
  }

  const parsedImages = { ...DEFAULT_CONTENT.images };
  for (const key of IMAGE_KEYS) {
    if (!imageUrl(images[key])) return null;
    parsedImages[key] = images[key] as string;
  }

  return {
    brand: {
      tagline: brand.tagline as string,
      story: brand.story as string,
      email: brand.email as string,
      supportEmail: brand.supportEmail as string,
      phone: brand.phone as string,
      instagramUrl: brand.instagramUrl as string,
      youtubeUrl: brand.youtubeUrl as string,
    },
    soaps: parsedSoaps,
    ingredientLabels: parsedLabels,
    images: parsedImages,
  };
}

export function loadContent(): EditableContent {
  try {
    return parseContent(JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'))) ?? DEFAULT_CONTENT;
  } catch {
    return DEFAULT_CONTENT;
  }
}

export function saveContent(content: EditableContent): void {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  const temp = `${DATA_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(temp, `${JSON.stringify(content, null, 2)}\n`);
  fs.renameSync(temp, DATA_FILE);
}
