import { useEffect, useState } from 'react';
import { DEFAULT_CONTENT, type EditableContent } from './editable-content';

const STORAGE_KEY = 'gamanchi.content.v2';
const CACHE_TTL_MS = 5 * 60_000;

function isValidContent(data: unknown): data is EditableContent {
  if (!data || typeof data !== 'object') return false;
  const candidate = data as Partial<EditableContent>;
  return Boolean(candidate.brand && candidate.soaps && candidate.ingredientLabels && candidate.images);
}

function normalizeContent(data: EditableContent): EditableContent {
  if (data.images.logo === '/assets/gamanchis-logo-nav.png') {
    return {
      ...data,
      images: { ...data.images, logo: DEFAULT_CONTENT.images.logo },
    };
  }
  return data;
}

function readStoredEntry(): { content: EditableContent; fresh: boolean; found: boolean } {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { content: DEFAULT_CONTENT, fresh: false, found: false };
    const parsed = JSON.parse(raw) as { content?: unknown; fetchedAt?: unknown } | null;
    if (parsed && isValidContent(parsed.content)) {
      const fetchedAt = typeof parsed.fetchedAt === 'number' ? parsed.fetchedAt : 0;
      return {
        content: normalizeContent(parsed.content),
        fresh: Date.now() - fetchedAt < CACHE_TTL_MS,
        found: true,
      };
    }
    return { content: DEFAULT_CONTENT, fresh: false, found: false };
  } catch {
    return { content: DEFAULT_CONTENT, fresh: false, found: false };
  }
}

let cachedContent: EditableContent | null = null;
let inflightRequest: Promise<EditableContent> | null = null;
let hasFetched = false;
let hasCheckedStorage = false;
const listeners = new Set<(next: EditableContent) => void>();

export function setCachedContent(next: EditableContent): void {
  const normalized = normalizeContent(next);
  cachedContent = normalized;
  hasFetched = true;
  hasCheckedStorage = true;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ content: normalized, fetchedAt: Date.now() }),
    );
  } catch {
    // Ignore quota or private-browsing storage errors.
  }
  for (const listener of listeners) listener(normalized);
}

function loadRemoteContent(): Promise<EditableContent> {
  if (inflightRequest) return inflightRequest;
  inflightRequest = fetch('/api/content')
    .then((res) => (res.ok ? res.json() : null))
    .then((data: unknown) => {
      hasFetched = true;
      if (isValidContent(data)) {
        const normalized = normalizeContent(data);
        setCachedContent(normalized);
        return normalized;
      }
      return cachedContent ?? DEFAULT_CONTENT;
    })
    .catch(() => cachedContent ?? DEFAULT_CONTENT)
    .finally(() => {
      inflightRequest = null;
    });
  return inflightRequest;
}

/**
 * Editable content renders DEFAULT_CONTENT on initial hydration to match the
 * prerendered HTML, then hydrates from localStorage and fetches once per 5 min TTL.
 */
export function useContent(): EditableContent {
  const [content, setContent] = useState<EditableContent>(() => cachedContent ?? DEFAULT_CONTENT);

  useEffect(() => {
    listeners.add(setContent);
    if (!hasCheckedStorage) {
      hasCheckedStorage = true;
      const stored = readStoredEntry();
      if (stored.found) {
        cachedContent = stored.content;
        for (const listener of listeners) listener(stored.content);
      }
      if (stored.fresh) {
        hasFetched = true;
      }
    }
    if (!hasFetched) {
      void loadRemoteContent();
    }
    return () => {
      listeners.delete(setContent);
    };
  }, []);

  return content;
}
