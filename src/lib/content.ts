import { useEffect, useState } from 'react';
import { DEFAULT_CONTENT, type EditableContent } from './editable-content';

const STORAGE_KEY = 'gamanchi.content.v1';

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

function readStoredContent(): EditableContent {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CONTENT;
    const parsed: unknown = JSON.parse(raw);
    return isValidContent(parsed) ? normalizeContent(parsed) : DEFAULT_CONTENT;
  } catch {
    return DEFAULT_CONTENT;
  }
}

let cachedContent: EditableContent | null = null;
let inflightRequest: Promise<EditableContent> | null = null;
let hasFetched = false;
const listeners = new Set<(next: EditableContent) => void>();

function getInitialContent(): EditableContent {
  if (!cachedContent) {
    cachedContent = typeof window !== 'undefined' ? readStoredContent() : DEFAULT_CONTENT;
  }
  return cachedContent;
}

export function setCachedContent(next: EditableContent): void {
  const normalized = normalizeContent(next);
  cachedContent = normalized;
  hasFetched = true;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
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
      return getInitialContent();
    })
    .catch(() => getInitialContent())
    .finally(() => {
      inflightRequest = null;
    });
  return inflightRequest;
}

/**
 * Editable content is fetched once per page load and shared across all components
 * so admin changes show up without duplicate network requests.
 */
export function useContent(): EditableContent {
  const [content, setContent] = useState<EditableContent>(getInitialContent);

  useEffect(() => {
    listeners.add(setContent);
    if (!hasFetched) {
      void loadRemoteContent();
    }
    return () => {
      listeners.delete(setContent);
    };
  }, []);

  return content;
}
