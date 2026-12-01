import { type FormEvent, type ReactNode, useEffect, useState } from 'react';
import { CartButton, useCart } from './Cart';
import {
  BRAND_INFO,
  type IngredientId,
  INGREDIENT_IMAGES,
  INGREDIENT_LABELS,
  type LabelId,
} from './lib/emberleaf-data';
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

function PageNav() {
  return (
    <nav
      className="ember-nav"
      aria-label="Primary"
      style={{
        paddingTop: 'calc(18px + env(safe-area-inset-top))',
        paddingLeft: 'calc(24px + env(safe-area-inset-left))',
        paddingRight: 'calc(24px + env(safe-area-inset-right))',
      }}
    >
      <a href="#/" className="ember-nav-brand" aria-label="Gamanchi's Home">
        <img
          src={BRAND_INFO.logoSrc}
          alt="Gamanchi's"
          style={{ height: '30px', width: 'auto', display: 'block' }}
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
        <li><a href="#/">HOME</a></li>
        <li><a href="#/shop">SHOP</a></li>
        <li><a href="#/about">ABOUT</a></li>
        <li><a href="#/contact">CONTACT</a></li>
        <li><CartButton /></li>
      </ul>
    </nav>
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
  const [name, pack] = product.title.split('|').map((part) => part.trim());
  const image = product.image
    ? product.image + (product.image.includes('?') ? '&width=720' : '?width=720')
    : null;

  const item = {
    variantId: product.variantId,
    title: product.title,
    price: product.price,
    compareAt: product.compareAt,
    image: product.image,
  };

  return (
    <article className="shop-card">
      {image ? (
        <img src={image} alt={product.title} loading="lazy" />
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
  return (
    <PageShell>
      <p className="info-eyebrow">ABOUT US</p>
      <h1 className="info-title">Purely organic,<br />rooted in ritual.</h1>
      <p className="info-lead">{BRAND_INFO.story}</p>
      <p className="info-lead" style={{ marginTop: 16, opacity: 0.85 }}>
        {BRAND_INFO.tagline.replace(' · ', ' — ')}
      </p>

      <section className="info-section">
        <h2>Our ingredients</h2>
        <div className="info-grid">
          {INGREDIENTS.map(({ id, label }) => (
            <div className="info-card" key={id}>
              <img src={INGREDIENT_IMAGES[id]} alt={INGREDIENT_LABELS[label]} />
              <span>{INGREDIENT_LABELS[label]}</span>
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
  const [sent, setSent] = useState(false);

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const name = String(data.get('name') ?? '');
    const email = String(data.get('email') ?? '');
    const message = String(data.get('message') ?? '');
    const subject = `Website enquiry from ${name}`;
    const body = `${message}\n\nFrom: ${name} <${email}>`;
    window.location.href = `mailto:${BRAND_INFO.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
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
            <a className="info-text-link" href={`mailto:${BRAND_INFO.email}`}>{BRAND_INFO.email}</a>
            <a className="info-text-link" href={`mailto:${BRAND_INFO.supportEmail}`}>{BRAND_INFO.supportEmail}</a>
          </div>
          <div className="info-panel">
            <h3>Phone</h3>
            <a className="info-text-link" href={`tel:${BRAND_INFO.phone.replace(/\s+/g, '')}`}>
              {BRAND_INFO.phone}
            </a>
          </div>
          <div className="info-panel">
            <h3>Follow us</h3>
            <a className="info-text-link" href={BRAND_INFO.instagramUrl} target="_blank" rel="noopener noreferrer">
              INSTAGRAM ↗
            </a>
            <a className="info-text-link" href={BRAND_INFO.youtubeUrl} target="_blank" rel="noopener noreferrer">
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
