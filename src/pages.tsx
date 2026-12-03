import { type FormEvent, type ReactNode, useEffect, useState } from 'react';
import { ArrowRight, ChevronDown, Menu, Search, X } from 'lucide-react';
import { CartButton, useCart } from './Cart';
import { NavSprigLogo } from './components/BotanicalArt';
import { SearchOverlay } from './components/SearchOverlay';
import { SoapQuizModal } from './components/SoapQuizModal';
import { type IngredientId, type LabelId } from './lib/emberleaf-data';
import { DEFAULT_CONTENT } from './lib/editable-content';
import { EDITORIAL_IMAGES } from './lib/editorial-data';
import { useContent } from './lib/content';
import {
  checkoutUrl,
  fetchCatalog,
  formatPrice,
  type ShopProduct,
} from './lib/shopify';

const INGREDIENTS: ReadonlyArray<{ id: IngredientId; label: LabelId; note: string }> = [
  { id: 'i_haldi', label: 't_haldi', note: 'Golden radiance & gentle skin renewal' },
  { id: 'i_tulsi', label: 't_tulsi', note: 'Sacred purifying botanical clarity' },
  { id: 'i_kesar', label: 't_kesar', note: 'Rich saffron luminosity & warmth' },
  { id: 'i_sandal', label: 't_sandal', note: 'Cooling woodsy calm & smooth finish' },
  { id: 'i_neem', label: 't_neem', note: 'Clarifying herbal protection for all skin' },
];

export function currentRoute(): string {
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
            <NavSprigLogo className="atelier-brand-icon" />
            <span className="atelier-brand-text">
              <span className="atelier-brand-top">Gamanchi&rsquo;s</span>
              <span className="atelier-brand-bottom">Soap Atelier</span>
            </span>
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
              Gift Sets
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
              Gift Sets
            </button>
            <a href="#/contact" onClick={() => setMenuOpen(false)}>
              Contact
            </a>
          </div>
        ) : null}
      </header>

      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
      {!onOpenQuiz ? (
        <SoapQuizModal open={internalQuizOpen} onClose={() => setInternalQuizOpen(false)} />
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
            <NavSprigLogo className="atelier-brand-icon" />
            <span className="atelier-brand-text">
              <span className="atelier-brand-top">Gamanchi&rsquo;s</span>
              <span className="atelier-brand-bottom">Soap Atelier</span>
            </span>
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
            <a href={`tel:${content.brand.phone.replace(/\s+/g, '')}`}>{content.brand.phone}</a>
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
        <span>100% Natural · Skin Friendly · Handcrafted</span>
      </div>
    </footer>
  );
}

function PageShell({ children }: { children: ReactNode }) {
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

interface GroupedSoap {
  id: 'kesar-haldi' | 'neem-calm';
  title: string;
  subtitle: string;
  notes: string;
  image: string;
  variants: ShopProduct[];
}

function buildTwoSoapGroups(products: ShopProduct[]): GroupedSoap[] {
  const kesarVariants = products.filter(
    (p) => p.title.toUpperCase().includes('KESAR') && !p.title.toUpperCase().includes('COMBO'),
  );
  const neemVariants = products.filter(
    (p) => p.title.toUpperCase().includes('NEEM') && !p.title.toUpperCase().includes('COMBO') && !p.title.toUpperCase().includes('HALDI'),
  );

  return [
    {
      id: 'kesar-haldi',
      title: 'Kesar Haldi',
      subtitle: 'Brightening · Warm Saffron',
      notes: 'Handcrafted with Kashmiri saffron, golden wild turmeric & nourishing botanical oils.',
      image: EDITORIAL_IMAGES.cardOatHaldi,
      variants: kesarVariants.length
        ? kesarVariants
        : [
            {
              variantId: '47792332570864',
              title: 'KESAR HALDI GLOW | Pack of 1',
              price: 199,
              compareAt: 299,
              image: EDITORIAL_IMAGES.cardOatHaldi,
              available: true,
            },
          ],
    },
    {
      id: 'neem-calm',
      title: 'Neem Calm',
      subtitle: 'Fresh · Tulsi & Neem',
      notes: 'Small-batch clarifying blend of cooling neem leaf & sacred tulsi for gentle daily balance.',
      image: EDITORIAL_IMAGES.cardTulsiNeem,
      variants: neemVariants.length
        ? neemVariants
        : [
            {
              variantId: '47803195523312',
              title: 'TULSI NEEM CALM | Pack of 1',
              price: 199,
              compareAt: 299,
              image: EDITORIAL_IMAGES.cardTulsiNeem,
              available: true,
            },
          ],
    },
  ];
}

function TwoSoapShopCard({ soap }: { soap: GroupedSoap }) {
  const { add } = useCart();
  const [selectedIdx, setSelectedIdx] = useState(0);
  const activeVariant = soap.variants[selectedIdx] ?? soap.variants[0];
  const packLabel = activeVariant.title.split('|')[1]?.trim() || 'Pack of 1';

  const item = {
    variantId: activeVariant.variantId,
    title: `${soap.title} | ${packLabel}`,
    price: activeVariant.price,
    compareAt: activeVariant.compareAt,
    image: soap.image,
  };

  return (
    <article className="shop-arch-card">
      <div className="shop-arch-frame">
        <img src={soap.image} alt={`${soap.title} handmade natural soap`} decoding="async" />
      </div>
      <div className="shop-card-body">
        <h2>{soap.title}</h2>
        <p className="shop-pack">{soap.subtitle}</p>
        <p className="shop-notes">{soap.notes}</p>
        {soap.variants.length > 1 ? (
          <div className="shop-pack-pills" role="group" aria-label={`Pack options for ${soap.title}`}>
            {soap.variants.map((variant, idx) => {
              const label = variant.title.split('|')[1]?.trim() || `Option ${idx + 1}`;
              return (
                <button
                  key={variant.variantId}
                  type="button"
                  className={`pack-pill${idx === selectedIdx ? ' is-active' : ''}`}
                  onClick={() => setSelectedIdx(idx)}
                >
                  {label}
                </button>
              );
            })}
          </div>
        ) : (
          <p className="shop-pack">{packLabel}</p>
        )}
        <p className="shop-price">
          {formatPrice(activeVariant.price)}
          {activeVariant.compareAt ? <s>{formatPrice(activeVariant.compareAt)}</s> : null}
        </p>
      </div>
      <div className="shop-actions">
        <button
          type="button"
          className="pill-btn dark"
          disabled={!activeVariant.available}
          onClick={() => add(item)}
        >
          {activeVariant.available ? 'ADD TO BAG' : 'SOLD OUT'}
        </button>
        <button
          type="button"
          className="pill-btn outline-dark"
          disabled={!activeVariant.available}
          onClick={() =>
            window.location.assign(checkoutUrl([{ variantId: activeVariant.variantId, qty: 1 }]))
          }
        >
          BUY NOW
        </button>
      </div>
    </article>
  );
}

export function ShopPage() {
  const { add } = useCart();
  const [products, setProducts] = useState<ShopProduct[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    fetchCatalog()
      .then((list) => {
        if (active) setProducts(list);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const soaps = products ? buildTwoSoapGroups(products) : [];
  const combo = products?.find((p) => p.title.toUpperCase().includes('COMBO'));

  return (
    <PageShell>
      <p className="info-eyebrow">THE COLLECTION · 2 SIGNATURE SOAPS</p>
      <h1 className="info-title">
        Two pure bars.
        <br />
        <em>One daily ritual.</em>
      </h1>
      <p className="info-lead">
        We craft strictly two signature botanical soaps — golden Kesar Haldi and soothing Neem Calm.
        Choose your bar, pick a single or twin pack, and check out securely with UPI, cards, or
        netbanking.
      </p>

      {failed ? (
        <p className="shop-status">The shop could not load right now. Please refresh in a moment.</p>
      ) : products === null ? (
        <p className="shop-status">LOADING SOAPS…</p>
      ) : (
        <>
          <div className="shop-grid shop-grid--two">
            {soaps.map((soap) => (
              <TwoSoapShopCard key={soap.id} soap={soap} />
            ))}
          </div>

          {combo ? (
            <div className="shop-combo-banner">
              <div className="shop-combo-media">
                <img src={EDITORIAL_IMAGES.giftBox} alt="Kesar Haldi and Neem Calm duo gift box" />
              </div>
              <div className="shop-combo-copy">
                <p className="shop-pack">BOTH SIGNATURE BARS · GIFT READY</p>
                <h2>Kesar Haldi &amp; Neem Calm Duo</h2>
                <p>
                  Can&rsquo;t decide between morning glow and evening calm? Take one of each in our
                  wrapped twin set for {formatPrice(combo.price)}{' '}
                  {combo.compareAt ? <s>{formatPrice(combo.compareAt)}</s> : null}.
                </p>
              </div>
              <div className="shop-combo-actions">
                <button
                  type="button"
                  className="pill-btn dark"
                  onClick={() =>
                    add({
                      variantId: combo.variantId,
                      title: combo.title,
                      price: combo.price,
                      compareAt: combo.compareAt,
                      image: EDITORIAL_IMAGES.giftBox,
                    })
                  }
                >
                  ADD DUO TO BAG <ArrowRight size={14} />
                </button>
              </div>
            </div>
          ) : null}
        </>
      )}

      <div className="info-actions">
        <a className="pill-btn outline-dark" href="#/contact">
          QUESTIONS? CONTACT US <ArrowRight size={14} />
        </a>
      </div>
    </PageShell>
  );
}

export function AboutPage() {
  const content = useContent();
  return (
    <PageShell>
      <p className="info-eyebrow">MADE WITH INTENTION</p>
      <h1 className="info-title">
        Not just soap.
        <br />
        <em>A quiet ritual.</em>
      </h1>
      <p className="info-lead">{content.brand.story}</p>

      <div className="about-hero-split">
        <div className="about-photo-frame">
          <img
            src={EDITORIAL_IMAGES.storyCraft}
            alt="Handcrafted sage botanical soap bars resting on travertine with fresh tulsi leaves"
          />
        </div>
        <div className="about-philosophy">
          <h2>What we stand for</h2>
          <ul className="info-list">
            <li>100% natural, sulfate-free &amp; chemical-free formulations</li>
            <li>Gentle, cold-cured nourishment tailored for all skin types</li>
            <li>Inspired by timeless Indian botanical rituals &amp; apothecary craft</li>
            <li>Honest ingredients: Haldi, Tulsi, Kesar, Red Sandalwood &amp; Neem</li>
          </ul>
        </div>
      </div>

      <section className="info-section">
        <h2>Our botanical pantry</h2>
        <div className="info-grid">
          {INGREDIENTS.map(({ id, label, note }) => (
            <div className="info-card" key={id}>
              <div className="info-card-disc">
                <img
                  src={content.images[id]}
                  alt={content.ingredientLabels[label]}
                  decoding="async"
                  onError={(e) => {
                    if (!e.currentTarget.dataset.fallback) {
                      e.currentTarget.dataset.fallback = '1';
                      e.currentTarget.src = DEFAULT_CONTENT.images[id];
                    }
                  }}
                />
              </div>
              <span>{content.ingredientLabels[label]}</span>
              <p>{note}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="info-actions">
        <a className="pill-btn dark" href="#/shop">
          DISCOVER THE COLLECTION <ArrowRight size={14} />
        </a>
        <a className="pill-btn outline-dark" href="#/contact">
          CONTACT US <ArrowRight size={14} />
        </a>
      </div>
    </PageShell>
  );
}

export function ContactPage() {
  const content = useContent();
  const [sent, setSent] = useState(false);

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const name = String(data.get('name') ?? '');
    const email = String(data.get('email') ?? '');
    const message = String(data.get('message') ?? '');
    const subject = `Website enquiry from ${name}`;
    const body = `${message}\n\nFrom: ${name} <${email}>`;
    window.location.href = `mailto:${content.brand.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setSent(true);
  };

  return (
    <PageShell>
      <p className="info-eyebrow">CONTACT US</p>
      <h1 className="info-title">
        We&rsquo;d love to
        <br />
        <em>hear from you.</em>
      </h1>
      <p className="info-lead">
        Questions about our botanical blends, custom gift sets, or an order? Reach out and we will
        be delighted to assist.
      </p>

      <section className="info-section">
        <div className="info-contact-grid">
          <div className="info-panel">
            <h3>Email</h3>
            <a className="info-text-link" href={`mailto:${content.brand.email}`}>
              {content.brand.email}
            </a>
            <a className="info-text-link" href={`mailto:${content.brand.supportEmail}`}>
              {content.brand.supportEmail}
            </a>
          </div>
          <div className="info-panel">
            <h3>Phone</h3>
            <a className="info-text-link" href={`tel:${content.brand.phone.replace(/\s+/g, '')}`}>
              {content.brand.phone}
            </a>
          </div>
          <div className="info-panel">
            <h3>Follow Us</h3>
            <a
              className="info-text-link"
              href={content.brand.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Instagram ↗
            </a>
            <a
              className="info-text-link"
              href={content.brand.youtubeUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              YouTube ↗
            </a>
          </div>
        </div>
      </section>

      <section className="info-section">
        <h2>Send a message</h2>
        <form className="info-form" onSubmit={submit}>
          <label>
            Your name
            <input name="name" type="text" required autoComplete="name" />
          </label>
          <label>
            Your email
            <input name="email" type="email" required autoComplete="email" />
          </label>
          <label>
            Message
            <textarea name="message" rows={5} required />
          </label>
          <button type="submit" className="pill-btn dark">
            OPEN EMAIL APP ↗
          </button>
          {sent ? (
            <p className="info-note">Your email app should open shortly with your message ready.</p>
          ) : null}
        </form>
      </section>

      <div className="info-actions">
        <a className="pill-btn outline-dark" href="#/">
          BACK TO HOME
        </a>
        <a className="pill-btn outline-dark" href="#/about">
          OUR STORY
        </a>
      </div>
    </PageShell>
  );
}
