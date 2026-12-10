import { useEffect, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import { useCart } from '../Cart';
import { ESSENTIAL_BARS } from '../lib/editorial-data';
import { formatPrice } from '../lib/shopify';

export function SearchOverlay({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { add } = useCart();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const trimmed = query.trim().toLowerCase();
  const results = ESSENTIAL_BARS.filter(
    (item) =>
      !trimmed ||
      item.title.toLowerCase().includes(trimmed) ||
      item.subtitle.toLowerCase().includes(trimmed) ||
      item.notes.toLowerCase().includes(trimmed),
  );

  return (
    <div className="atelier-modal-overlay" onClick={onClose}>
      <div
        className="atelier-search-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Search soaps and botanicals"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="search-bar-row">
          <Search size={18} />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Haldi, Tulsi, Neem, Sandalwood…"
            aria-label="Search soaps"
          />
          <button type="button" className="search-close-btn" onClick={onClose} aria-label="Close search">
            <X size={18} />
          </button>
        </div>

        <div className="search-results-grid">
          {results.length === 0 ? (
            <p className="search-empty">
              No matching bars found for &ldquo;{query}&rdquo;. Try Haldi, Tulsi, Neem, or Sandalwood.
            </p>
          ) : (
            results.map((bar) => (
              <div className="search-result-card" key={bar.id}>
                <img src={bar.image} alt={bar.alt} />
                <div className="search-result-info">
                  <h4>
                    <a href={`#/soap/${bar.slug}`} onClick={onClose}>
                      {bar.title}
                    </a>
                  </h4>
                  <p>{bar.subtitle}</p>
                  <span>{formatPrice(bar.price)}</span>
                </div>
                <button
                  type="button"
                  className="search-add-btn"
                  onClick={() => {
                    add({
                      variantId: bar.variantId,
                      title: `${bar.title} | ${bar.pack}`,
                      price: bar.price,
                      compareAt: bar.regularPrice,
                      image: bar.image,
                    });
                    onClose();
                  }}
                >
                  ADD <ArrowRight size={13} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
