import { type FormEvent, type ReactNode, useEffect, useState } from 'react';
import { CartButton, useCart } from './Cart';
import { type IngredientId, type LabelId } from './lib/emberleaf-data';
import { DEFAULT_CONTENT } from './lib/editable-content';
import { useContent } from './lib/content';
import {
  checkoutUrl,
  fetchCatalog,
  formatPrice,
  type ShopProduct,
} from './lib/shopify';

const INGREDIENTS: ReadonlyArray<{ id: IngredientId; label: LabelId }> = [
  { id: 'i_haldi', label: 't_haldi' },
  { id: 'i_tulsi', label: 't_tulsi' },
  { id: 'i_kesar', label: 't_kesar' },
  { id: 'i_sandal', label: 't_sandal' },
  { id: 'i_neem', label: 't_neem' },
];

export function currentRoute(): string {
  return window.location.hash.replace(/^#\/?/, '').split('?')[0] || 'home';
}

const PAGE_LINKS: ReadonlyArray<{ label: string; route: string; href: string }> = [
  { label: 'HOME', route: 'home', href: '#/' },
  { label: 'SHOP', route: 'shop', href: '#/shop' },
  { label: 'ABOUT', route: 'about', href: '#/about' },
  { label: 'CONTACT', route: 'contact', href: '#/contact' },
];

function PageNav() {
  const content = useContent();
  const route = currentRoute();
  return (
    <nav
      className="ember-nav ember-nav--page"
      aria-label="Primary"
      style={{
        paddingTop: 'calc(18px + env(safe-area-inset-top))',
        paddingLeft: 'calc(24px + env(safe-area-inset-left))',
        paddingRight: 'calc(24px + env(safe-area-inset-right))',
      }}
    >
      <a href="#/" className="ember-nav-brand" aria-label="Gamanchi's Home">
        <img
          src={content.images.logo}
          alt="Gamanchi's"
          width={53}
          height={30}
          style={{ height: '30px', width: 'auto', display: 'block' }}
          onError={(e) => {
            if (!e.currentTarget.dataset.fallback) {
              e.currentTarget.dataset.fallback = '1';
              e.currentTarget.src = DEFAULT_CONTENT.images.logo;
            }
          }}
        />
      </a>
      <ul
        className="ember-nav-links"
        style={{
          gap: 'clamp(8px, 2.2vw, 24px)',
          fontSize: 'clamp(10px, 1.3vw, 13px)',
          letterSpacing: '0.08em',
        }}
      >
        {PAGE_LINKS.map((link) => (
          <li key={link.label}>
            <a href={link.href} aria-current={route === link.route ? 'page' : undefined}>
              {link.label}
            </a>
          </li>
        ))}
        <li><CartButton /></li>
      </ul>
    </nav>
  );
}

function SiteFooter() {
  const content = useContent();
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="site-footer-brand">
          <img
            src={content.images.logo}
            alt="Gamanchi's"
            width={60}
            height={34}
            loading="lazy"
            decoding="async"
            onError={(e) => {
              if (!e.currentTarget.dataset.fallback) {
                e.currentTarget.dataset.fallback = '1';
                e.currentTarget.src = DEFAULT_CONTENT.images.logo;
              }
            }}
          />
          <p className="site-footer-tag">{content.brand.tagline}</p>
        </div>
        <div className="site-footer-cols">
          <div>
            <h4>Shop</h4>
            <a href="#/shop">Soaps</a>
            <a href="#/shop">Combos</a>
          </div>
          <div>
            <h4>Company</h4>
            <a href="#/about">About us</a>
            <a href="#/contact">Contact</a>
          </div>
          <div>
            <h4>Reach us</h4>
            <a href={`mailto:${content.brand.email}`}>{content.brand.email}</a>
            <a href={`tel:${content.brand.phone.replace(/\s+/g, '')}`}>{content.brand.phone}</a>
          </div>
        </div>
      </div>
      <div className="site-footer-base">
        <span>© {new Date().getFullYear()} Gamanchi's. All rights reserved.</span>
        <span>100% natural · chemical-free</span>
      </div>
    </footer>
  );
}

function PageShell({ children }: { children: ReactNode }) {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  return (
    <>
      <PageNav />
      <main className="info-page">
        <div className="info-wrap">{children}</div>
      </main>
      <SiteFooter />
    </>
  );
}

function ActionLink({ href, children, external }: { href: string; children: ReactNode; external?: boolean }) {
  return (
    <a
      className="info-btn"
      href={href}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {children}
    </a>
  );
}

function ShopCard({ product }: { product: ShopProduct }) {
  const { add } = useCart();
  const content = useContent();
  const [name, pack] = product.title.split('|').map((part) => part.trim());
  const initialImage = product.image
    ? product.image + (product.image.includes('?') ? '&width=540' : '?width=540')
    : null;
  const fallbackImage = product.title.toUpperCase().includes('NEEM') && !product.title.toUpperCase().includes('HALDI')
    ? content.images.soap_r
    : content.images.soap_l;
  const [imgSrc, setImgSrc] = useState<string | null>(initialImage ?? fallbackImage);

  useEffect(() => {
    setImgSrc(initialImage ?? fallbackImage);
  }, [initialImage, fallbackImage]);

  const item = {
    variantId: product.variantId,
    title: product.title,
    price: product.price,
    compareAt: product.compareAt,
    image: imgSrc ?? product.image,
  };

  return (
    <article className="shop-card">
      {imgSrc ? (
        <img
          src={imgSrc}
          alt={product.title}
          decoding="async"
          onError={() => {
            setImgSrc((current) => (current && current !== fallbackImage ? fallbackImage : null));
          }}
        />
      ) : (
        <div className="shop-card-ph" aria-hidden="true" />
      )}
      <div className="shop-card-body">
        <h2>{name}</h2>
        {pack ? <p className="shop-pack">{pack.toUpperCase()}</p> : null}
        <p className="shop-price">
          {formatPrice(product.price)}
          {product.compareAt ? <s>{formatPrice(product.compareAt)}</s> : null}
        </p>
      </div>
      <div className="shop-actions">
        <button
          type="button"
          className="shop-btn"
          disabled={!product.available}
          onClick={() => add(item)}
        >
          {product.available ? 'ADD TO CART' : 'SOLD OUT'}
        </button>
        <button
          type="button"
          className="shop-btn ghost"
          disabled={!product.available}
          onClick={() =>
            window.location.assign(checkoutUrl([{ variantId: product.variantId, qty: 1 }]))
          }
        >
          BUY NOW
        </button>
      </div>
    </article>
  );
}

export function ShopPage() {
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

  return (
    <PageShell>
      <p className="info-eyebrow">SHOP</p>
      <h1 className="info-title">The soap<br />ritual.</h1>
      <p className="info-lead">
        Handcrafted, 100% natural bars for every skin type. Pick a blend, add it to your cart and
        check out securely with UPI, cards or netbanking.
      </p>

      {failed ? (
        <p className="shop-status">The shop could not load right now. Please refresh in a moment.</p>
      ) : products === null ? (
        <p className="shop-status">LOADING SOAPS…</p>
      ) : (
        <div className="shop-grid">
          {products.map((product) => (
            <ShopCard key={product.variantId} product={product} />
          ))}
        </div>
      )}

      <div className="info-actions">
        <ActionLink href="#/contact">QUESTIONS? CONTACT US</ActionLink>
      </div>
    </PageShell>
  );
}

export function AboutPage() {
  const content = useContent();
  return (
    <PageShell>
      <p className="info-eyebrow">ABOUT US</p>
      <h1 className="info-title">Purely organic,<br />rooted in ritual.</h1>
      <p className="info-lead">{content.brand.story}</p>
      <p className="info-lead" style={{ marginTop: 16, opacity: 0.85 }}>
        {content.brand.tagline.replace(' · ', ' — ')}
      </p>

      <section className="info-section">
        <h2>Our ingredients</h2>
        <div className="info-grid">
          {INGREDIENTS.map(({ id, label }) => (
            <div className="info-card" key={id}>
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
              <span>{content.ingredientLabels[label]}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="info-section">
        <h2>What we stand for</h2>
        <ul className="info-list">
          <li>100% natural, chemical-free soaps</li>
          <li>Made for all skin types</li>
          <li>Inspired by age-old Indian rituals and remedies</li>
          <li>Honest ingredients: Haldi, Tulsi, Kesar, Red Sandalwood and Neem</li>
        </ul>
      </section>

      <div className="info-actions">
        <ActionLink href="#/shop">SHOP THE SOAPS</ActionLink>
        <ActionLink href="#/contact">CONTACT US</ActionLink>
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
      <h1 className="info-title">We'd love to<br />hear from you.</h1>
      <p className="info-lead">
        Questions about our soaps, ingredients or an order? Reach out and we'll get back to you.
      </p>

      <section className="info-section">
        <div className="info-contact-grid">
          <div className="info-panel">
            <h3>Email</h3>
            <a className="info-text-link" href={`mailto:${content.brand.email}`}>{content.brand.email}</a>
            <a className="info-text-link" href={`mailto:${content.brand.supportEmail}`}>{content.brand.supportEmail}</a>
          </div>
          <div className="info-panel">
            <h3>Phone</h3>
            <a className="info-text-link" href={`tel:${content.brand.phone.replace(/\s+/g, '')}`}>
              {content.brand.phone}
            </a>
          </div>
          <div className="info-panel">
            <h3>Follow us</h3>
            <a className="info-text-link" href={content.brand.instagramUrl} target="_blank" rel="noopener noreferrer">
              INSTAGRAM ↗
            </a>
            <a className="info-text-link" href={content.brand.youtubeUrl} target="_blank" rel="noopener noreferrer">
              YOUTUBE ↗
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
          <button type="submit">OPEN EMAIL APP ↗</button>
        </form>
        <p className="info-note">
          {sent
            ? 'Your email app should open with the message ready to send.'
            : 'This opens your email app with the message ready to send.'}
        </p>
      </section>

      <div className="info-actions">
        <ActionLink href="#/">BACK TO HOME</ActionLink>
        <ActionLink href="#/about">ABOUT US</ActionLink>
      </div>
    </PageShell>
  );
}
