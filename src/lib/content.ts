import { useEffect, useState } from 'react';
import { DEFAULT_CONTENT, type EditableContent } from './editable-content';

/**
 * Editable content is fetched so admin changes show up without a rebuild.
 * On static hosting (no API) the baked-in defaults keep the site working.
 */
export function useContent(): EditableContent {
  const [content, setContent] = useState<EditableContent>(DEFAULT_CONTENT);

  useEffect(() => {
    let active = true;
    fetch('/api/content')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: EditableContent | null) => {
        if (active && data?.brand && data.soaps && data.ingredientLabels) setContent(data);
      })
      .catch(() => {
        // Static hosting: the defaults are already in place.
      });
    return () => {
      active = false;
    };
  }, []);

  return content;
}
