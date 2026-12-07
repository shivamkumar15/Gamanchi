import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Droplet, Heart, Leaf, Plus } from 'lucide-react';
import { useCart } from './Cart';
import {
  CornerBotanicalSprig,
  HeroCircularSeal,
  LotusOrbitEmblem,
  StoryBranchArt,
} from './components/BotanicalArt';
import { SoapQuizModal } from './components/SoapQuizModal';
import { useContent } from './lib/content';
import {
  EDITORIAL_IMAGES,
  ESSENTIAL_BARS,
  HERO_SLIDES,
  SCENT_NODES,
  type EssentialBar,
  type ScentNode,
} from './lib/editorial-data';
import { formatPrice } from './lib/shopify';
import { BundleOffers, PageNav, SiteFooter } from './pages';

export default function App() {
  const { add } = useCart();
  const content = useContent();
  const [slideIdx, setSlideIdx] = useState(0);
  const [quizOpen, setQuizOpen] = useState(false);
  const [selectedScent, setSelectedScent] = useState<ScentNode | null>(null);

  useEffect(() => {
    if ('scrollRestoration' in history) {
      history.scrollRestoration = 'manual';
    }
    window.scrollTo(0, 0);
  }, []);

  const currentSlide = HERO_SLIDES[slideIdx];
  const prevSlide = () => setSlideIdx((i) => (i - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  const nextSlide = () => setSlideIdx((i) => (i + 1) % HERO_SLIDES.length);

  const addBarToBag = (bar: EssentialBar) => {
    const dynamicSoap = bar.soapKey ? content.soaps[bar.soapKey] : null;
    add({
      variantId: bar.variantId,
      title: `${dynamicSoap?.title ?? bar.title} | ${dynamicSoap?.pack ?? bar.pack}`,
      price: dynamicSoap?.price ?? bar.price,
      compareAt: dynamicSoap?.regularPrice ?? bar.regularPrice,
      image: bar.image,
    });
  };

  const addScentBar = (scent: ScentNode) => {
    const matched = ESSENTIAL_BARS.find((b) => b.variantId === scent.variantId) ?? ESSENTIAL_BARS[0];
    addBarToBag(matched);
  };

  return (
    <div className="atelier-home">
      <PageNav variant="hero" onOpenQuiz={() => setQuizOpen(true)} />

      {/* 1. Editorial Hero */}
      <section className="atelier-hero" aria-label="Featured botanical soaps">
        <div className="hero-media" aria-hidden="true">
          {HERO_SLIDES.map((slide, idx) => (
            <img
              key={slide.id}
              src={slide.image}
              alt=""
              className={`hero-bg-img${idx === slideIdx ? ' is-active' : ''}`}
              loading={idx === 0 ? 'eager' : 'lazy'}
              decoding="async"
            />
          ))}
          <div className="hero-scrim" />
        </div>

        <div className="hero-content-wrap">
          <HeroCircularSeal />

          <div className="hero-copy-block" key={currentSlide.id}>
            <p className="hero-eyebrow">{currentSlide.eyebrow}</p>
            <h1 className="hero-headline">
              {currentSlide.titleLine1}
              <br />
              {currentSlide.titlePrefix2}
              <em>{currentSlide.titleItalic2}</em>
              {currentSlide.titleSuffix2}
            </h1>
            <p className="hero-lead">{currentSlide.lead}</p>
            <div className="hero-cta-row">
              <a className="pill-btn light" href={currentSlide.ctaHref}>
                {currentSlide.ctaLabel} <ArrowRight size={15} strokeWidth={1.6} />
              </a>
            </div>
          </div>

          <div className="hero-bottom-bar">
            <ul className="hero-trust-list">
              <li className="hero-trust-dash" aria-hidden="true" />
              <li>
                <Leaf size={15} strokeWidth={1.4} />
                <span>100% Natural</span>
              </li>
              <li>
                <Droplet size={15} strokeWidth={1.4} />
                <span>Skin Friendly</span>
              </li>
              <li>
                <Heart size={15} strokeWidth={1.4} />
                <span>Handcrafted</span>
              </li>
            </ul>

            <div className="hero-pager">
              <span className="hero-counter">
                0{slideIdx + 1} <span className="hero-counter-muted">/ 0{HERO_SLIDES.length}</span>
              </span>
              <div className="hero-arrows">
                <button
                  type="button"
                  className="hero-arrow-btn"
                  onClick={prevSlide}
                  aria-label="Previous featured soap"
                >
                  <ArrowLeft size={15} strokeWidth={1.5} />
                </button>
                <button
                  type="button"
                  className="hero-arrow-btn"
                  onClick={nextSlide}
                  aria-label="Next featured soap"
                >
                  <ArrowRight size={15} strokeWidth={1.5} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. The Daily Essentials */}
      <section id="essentials" className="essentials-section">
        <CornerBotanicalSprig className="essentials-sprig" />
        <div className="essentials-inner">
          <div className="essentials-intro">
            <h2 className="essentials-heading">
              The daily
              <br />
              <em>essentials</em>
            </h2>
            <p className="essentials-copy">
              A little something for every kind of skin and every kind of day.
            </p>
            <a href="#/shop" className="editorial-link">
              EXPLORE ALL <ArrowRight size={14} strokeWidth={1.5} />
            </a>
          </div>

          <div className="essentials-grid">
            {ESSENTIAL_BARS.map((bar) => {
              const dynamicSoap = bar.soapKey ? content.soaps[bar.soapKey] : null;
              const displayPrice = dynamicSoap?.price ?? bar.price;
              return (
                <article className="essential-card" key={bar.id}>
                  <div className="essential-arch">
                    <a href="#/shop" className="essential-arch-link" aria-label={`View ${bar.title}`}>
                      <img src={bar.image} alt={bar.alt} loading="lazy" decoding="async" />
                    </a>
                    <button
                      type="button"
                      className="essential-quick-add"
                      onClick={() => addBarToBag(bar)}
                      aria-label={`Add ${bar.title} to bag`}
                    >
                      <Plus size={13} strokeWidth={1.8} />
                      <span>Add · {formatPrice(displayPrice)}</span>
                    </button>
                  </div>
                  <h3 className="essential-title">{bar.title}</h3>
                  <p className="essential-sub">{bar.subtitle}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Made with Intention — 50/50 Editorial Story Split */}
      <section className="story-split" aria-label="Our craft and story">
        <div className="story-split-media">
          <img
            src={EDITORIAL_IMAGES.storyCraft}
            alt="Small-batch handmade botanical soaps resting on travertine with fresh tulsi and blossoms"
            loading="lazy"
            decoding="async"
          />
        </div>
        <div className="story-split-panel">
          <StoryBranchArt className="story-branch-art" />
          <div className="story-split-copy">
            <p className="story-eyebrow">MADE WITH INTENTION</p>
            <h2 className="story-heading">
              Not just soap.
              <br />A little act <em>of self-care.</em>
            </h2>
            <p className="story-text">
              From nature&rsquo;s finest ingredients to thoughtful craftsmanship, every bar is made
              with care. {content.brand.story}
            </p>
            <a href="#/about" className="editorial-link">
              OUR STORY <ArrowRight size={14} strokeWidth={1.5} />
            </a>
          </div>
        </div>
      </section>

      {/* 4. Dark Botanical Quiz & Explore by Scent */}
      <section id="find-your-soap" className="quiz-scent-section">
        <img
          src={EDITORIAL_IMAGES.darkBotanicalBg}
          alt=""
          className="quiz-scent-bg"
          aria-hidden="true"
          loading="lazy"
          decoding="async"
        />
        <div className="quiz-scent-overlay" aria-hidden="true" />

        <div className="quiz-scent-inner">
          <div className="quiz-callout">
            <h2 className="quiz-heading">
              Find your
              <br />
              perfect soap
            </h2>
            <p className="quiz-sub">Take our quick quiz and discover your ideal match.</p>
            <button
              type="button"
              className="pill-btn outline-light"
              onClick={() => setQuizOpen(true)}
            >
              TAKE THE QUIZ <ArrowRight size={15} strokeWidth={1.6} />
            </button>
          </div>

          <div className="quiz-orbit-center">
            <LotusOrbitEmblem />
          </div>

          <div className="scent-glass-card">
            <h3 className="scent-card-title">Explore by Scent</h3>
            <div className="scent-nodes-row">
              {SCENT_NODES.map((node) => {
                const isSelected = selectedScent?.key === node.key;
                return (
                  <button
                    key={node.key}
                    type="button"
                    className={`scent-node${isSelected ? ' is-selected' : ''}`}
                    onClick={() => setSelectedScent(isSelected ? null : node)}
                    aria-pressed={isSelected}
                  >
                    <span className="scent-circle">
                      <img src={node.image} alt={`${node.label} botanical note`} loading="lazy" />
                    </span>
                    <span className="scent-label">{node.label}</span>
                  </button>
                );
              })}
            </div>

            {selectedScent ? (
              <div className="scent-preview-bar">
                <p>
                  <strong>{selectedScent.label}:</strong> {selectedScent.botanicals}
                </p>
                <button
                  type="button"
                  className="scent-add-link"
                  onClick={() => addScentBar(selectedScent)}
                >
                  Add {selectedScent.recommendedTitle} <ArrowRight size={13} />
                </button>
              </div>
            ) : null}

            <div className="scent-card-footer">
              <a href="#/shop" className="pill-btn outline-light small">
                EXPLORE SCENTS <ArrowRight size={14} strokeWidth={1.6} />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Gift the Goodness Rounded Banner */}
      <section id="gift-sets" className="gift-banner-section">
        <div className="gift-banner-card">
          <div className="gift-banner-media">
            <img
              src={EDITORIAL_IMAGES.giftBox}
              alt="Kraft-wrapped handmade soap gift set tied with twine and eucalyptus"
              loading="lazy"
              decoding="async"
            />
          </div>
          <div className="gift-banner-copy">
            <h2>Gift the goodness</h2>
            <p>Beautifully packaged. Thoughtfully curated.</p>
            <p>Trial 3-Pack — three signature bars, one easy price.</p>
          </div>
          <div className="gift-banner-action">
            <a href="#/shop" className="pill-btn light">
              SHOP GIFT SETS <ArrowRight size={15} strokeWidth={1.6} />
            </a>
          </div>
          <CornerBotanicalSprig className="gift-banner-sprig" />
        </div>
        <BundleOffers />
      </section>

      <SiteFooter />
      <SoapQuizModal open={quizOpen} onClose={() => setQuizOpen(false)} />
    </div>
  );
}
