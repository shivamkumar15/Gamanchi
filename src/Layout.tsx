import { Suspense, lazy, type ReactNode, useEffect, useState } from 'react';
import { ChevronDown, Menu, Search, X } from 'lucide-react';
import { CartButton } from './Cart';
import { useContent } from './lib/content';

const SearchOverlay = lazy(() =>
  import('./components/SearchOverlay').then((m) => ({ default: m.SearchOverlay })),
);
const SoapQuizModal = lazy(() =>
  import('./components/SoapQuizModal').then((m) => ({ default: m.SoapQuizModal })),
);

export function currentRoute(): string {
  if (typeof window === 'undefined') return 'home';
  const pathname = window.location.pathname.replace(/\/+$/, '');
  if (pathname === '/admin' || pathname.endsWith('/admin')) return 'admin';
  const hash = window.location.hash.replace(/^#\/?/, '');
  return hash.split('?')[0] || 'home';
}

export function PageNav({
  variant = 'light',
  onOpenQuiz,
}: {
  variant?: 'hero' | 'light';
  onOpenQuiz?: () => void;
}) {
  const route = currentRoute();
  const content = useContent();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [internalQuizOpen, setInternalQuizOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleFindYourSoap = () => {
    setMenuOpen(false);
    if (onOpenQuiz) {
      onOpenQuiz();
      return;
    }
    setInternalQuizOpen(true);
  };

  const handleGiftSets = () => {
    setMenuOpen(false);
    if (route === 'home') {
      document.getElementById('gift-sets')?.scrollIntoView({ behavior: 'smooth' });
    } else {
      window.location.hash = '#/shop';
    }
  };

  const navClass = [
    'atelier-nav',
    variant === 'hero' ? 'atelier-nav--hero' : 'atelier-nav--light',
    scrolled ? 'is-scrolled' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <>
      <header className={navClass}>
        <div className="atelier-nav-inner">
          <a href="#/" className="atelier-brand" aria-label="Gamanchi's Home">
            <img
              className="atelier-brand-logo"
              src={content.images.logo}
              alt="Gamanchi's"
              width={240}
              height={135}
              decoding="async"
            />
          </a>

          <nav className="atelier-nav-links" aria-label="Primary">
            <a
              href="#/shop"
              className={route === 'shop' ? 'is-active' : undefined}
              aria-current={route === 'shop' ? 'page' : undefined}
            >
              Shop <ChevronDown size={13} strokeWidth={1.6} aria-hidden="true" />
            </a>
            <button type="button" className="nav-link-btn" onClick={handleFindYourSoap}>
              Find Your Soap
            </button>
            <a
              href="#/about"
              className={route === 'about' ? 'is-active' : undefined}
              aria-current={route === 'about' ? 'page' : undefined}
            >
              Our Story
            </a>
            <button type="button" className="nav-link-btn" onClick={handleGiftSets}>
              Combo Packs
            </button>
            <a
              href="#/contact"
              className={route === 'contact' ? 'is-active' : undefined}
              aria-current={route === 'contact' ? 'page' : undefined}
            >
              Contact
            </a>
          </nav>

          <div className="atelier-nav-utils">
            <button
              type="button"
              className="nav-icon-btn"
              onClick={() => setSearchOpen(true)}
              aria-label="Search soaps"
            >
              <Search size={17} strokeWidth={1.5} />
            </button>
            <CartButton />
            <button
              type="button"
              className="nav-icon-btn nav-mobile-toggle"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X size={20} strokeWidth={1.5} /> : <Menu size={20} strokeWidth={1.5} />}
            </button>
          </div>
        </div>

        {menuOpen ? (
          <div className="atelier-mobile-menu">
            <a href="#/shop" onClick={() => setMenuOpen(false)}>
              Shop Collection
            </a>
            <button type="button" onClick={handleFindYourSoap}>
              Find Your Soap
            </button>
            <a href="#/about" onClick={() => setMenuOpen(false)}>
              Our Story
            </a>
            <button type="button" onClick={handleGiftSets}>
              Combo Packs
            </button>
            <a href="#/contact" onClick={() => setMenuOpen(false)}>
              Contact
            </a>
          </div>
        ) : null}
      </header>

      {searchOpen ? (
        <Suspense fallback={null}>
          <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
        </Suspense>
      ) : null}
      {!onOpenQuiz && internalQuizOpen ? (
        <Suspense fallback={null}>
          <SoapQuizModal open={internalQuizOpen} onClose={() => setInternalQuizOpen(false)} />
        </Suspense>
      ) : null}
    </>
  );
}

export function SiteFooter() {
  const content = useContent();
  return (
    <footer className="atelier-footer">
      <div className="atelier-footer-inner">
        <div className="atelier-footer-brand">
          <a href="#/" className="atelier-brand" aria-label="Gamanchi's Home">
            <img
              className="atelier-brand-logo"
              src={content.images.logo}
              alt="Gamanchi's"
              width={240}
              height={135}
              loading="lazy"
              decoding="async"
            />
          </a>
          <p className="atelier-footer-tag">{content.brand.tagline}</p>
          <p className="atelier-footer-story">{content.brand.story}</p>
        </div>

        <div className="atelier-footer-cols">
          <div>
            <h4>Shop</h4>
            <a href="#/shop">All Soaps</a>
            <a href="#/shop">Single Bars</a>
            <a href="#/shop">Gift Sets &amp; Combos</a>
          </div>
          <div>
            <h4>Atelier</h4>
            <a href="#/about">Our Story</a>
            <a href="#/about">Botanical Ingredients</a>
            <a href="#/contact">Contact Us</a>
          </div>
          <div>
            <h4>Reach Us</h4>
            <a href={`mailto:${content.brand.email}`}>{content.brand.email}</a>
            <a href={content.brand.instagramUrl} target="_blank" rel="noopener noreferrer">
              Instagram ↗
            </a>
            <a href={content.brand.youtubeUrl} target="_blank" rel="noopener noreferrer">
              YouTube ↗
            </a>
          </div>
        </div>
      </div>

      <div className="atelier-footer-base">
        <span>&copy; {new Date().getFullYear()} Gamanchi&rsquo;s Soap Atelier. All rights reserved.</span>
        <nav className="atelier-footer-legal" aria-label="Legal">
          <a href="#/privacy">Privacy Policy</a>
          <a href="#/terms">Terms of Service</a>
        </nav>
        <span>100% Natural · Skin Friendly · Handcrafted</span>
      </div>
    </footer>
  );
}

export function PageShell({ children }: { children: ReactNode }) {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  return (
    <div className="atelier-page-wrap">
      <PageNav variant="light" />
      <main className="info-page">
        <div className="info-wrap">{children}</div>
      </main>
      <SiteFooter />
    </div>
  );
}
