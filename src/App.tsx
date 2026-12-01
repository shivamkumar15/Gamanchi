import Lenis from 'lenis';
import { useEffect, useRef, useState } from 'react';
import { CartButton, useCart } from './Cart';
import {
  loadImage,
  renderKeyedFunnel,
  renderWhiteKeyedCutout,
} from './lib/canvas-keys';
import {
  ASSET_URLS,
  BRAND_INFO,
  COLORS,
  easeOutFigma,
  IngredientId,
  INGREDIENT_IMAGES,
  INGREDIENT_LABELS,
  LabelId,
  SOAP_IMAGES,
  SoapId,
  SPRITES,
} from './lib/emberleaf-data';
import {
  boxTransform,
  buildStates,
  computeKeyTarget,
  computeMetrics,
  computeSettleTarget,
  FrameMetrics,
  getSpriteCss,
  interpolateState,
  spriteTransform,
  StoryState,
} from './lib/emberleaf-layout';
import { formatPrice } from './lib/shopify';

const NAV_LINKS: ReadonlyArray<{ label: string; targetState?: number; href?: string }> = [
  { label: 'HOME', targetState: 0 },
  { label: 'SHOP', href: '#/shop' },
  { label: 'ABOUT', href: '#/about' },
  { label: 'CONTACT', href: '#/contact' },
];

const INGREDIENT_IDS: readonly IngredientId[] = [
  'i_haldi',
  'i_tulsi',
  'i_kesar',
  'i_sandal',
  'i_neem',
];

const LABEL_IDS: readonly LabelId[] = [
  't_haldi',
  't_tulsi',
  't_kesar',
  't_sandal',
  't_neem',
];

const SOAP_IDS: readonly SoapId[] = ['soap_l', 'soap_r'];

export default function App() {
  const { add } = useCart();
  const [ready, setReady] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );
  const [metrics, setMetrics] = useState<FrameMetrics>(() =>
    computeMetrics(
      typeof window !== 'undefined' ? window.innerWidth : 1440,
      typeof window !== 'undefined' ? window.innerHeight : 900,
    ),
  );
  const [trackHeight, setTrackHeight] = useState(() => {
    const vh = typeof window !== 'undefined' ? window.innerHeight : 900;
    const step = Math.max(320, vh);
    return 7 * step + vh;
  });

  const stageRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const bgFieldRef = useRef<HTMLDivElement>(null);
  const bgProdRef = useRef<HTMLDivElement>(null);
  const headlineRef = useRef<HTMLHeadingElement>(null);
  const blendsRef = useRef<HTMLDivElement>(null);
  const markRef = useRef<HTMLDivElement>(null);
  const funnelWrapRef = useRef<HTMLDivElement>(null);
  const funnelCanvasRef = useRef<HTMLCanvasElement>(null);
  const dropRef = useRef<HTMLDivElement>(null);
  const scrollHintRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);

  const ingredientCanvasRefs = useRef<Record<string, HTMLCanvasElement | null>>({});
  const soapCanvasRefs = useRef<Record<string, HTMLCanvasElement | null>>({});
  const productLabelRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const spriteRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const labelRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const metricsRef = useRef<FrameMetrics>(metrics);
  const statesRef = useRef<StoryState[]>(buildStates(metrics));
  const stepPxRef = useRef<number>(Math.max(320, typeof window !== 'undefined' ? window.innerHeight : 900));
  const lastWidthRef = useRef<number>(typeof window !== 'undefined' ? window.innerWidth : 1440);
  const lenisRef = useRef<Lenis | null>(null);
  const reducedMotionRef = useRef<boolean>(reducedMotion);
  const progressRef = useRef<number>(0);
  const programmaticRef = useRef<boolean>(false);

  useEffect(() => {
    reducedMotionRef.current = reducedMotion;
  }, [reducedMotion]);

  // Manual scroll restoration & start at top
  useEffect(() => {
    if ('scrollRestoration' in history) {
      history.scrollRestoration = 'manual';
    }
    window.scrollTo(0, 0);
  }, []);

  // Reduced motion media query listener
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Load fonts + stage assets + runtime canvas keys (2.5s failsafe)
  useEffect(() => {
    let active = true;
    const failsafe = window.setTimeout(() => {
      if (active) setReady(true);
    }, 2500);

    const fontPromise = document.fonts ? document.fonts.ready : Promise.resolve();
    const ingredientPromises = INGREDIENT_IDS.map((id) =>
      loadImage(INGREDIENT_IMAGES[id], false).then((img) => {
        const canvas = ingredientCanvasRefs.current[id];
        if (active && canvas) {
          renderWhiteKeyedCutout(img, canvas);
        }
      }),
    );

    const soapPromises = SOAP_IDS.map((id) =>
      loadImage(SOAP_IMAGES[id].src, false).then((img) => {
        const canvas = soapCanvasRefs.current[id];
        if (active && canvas) {
          renderWhiteKeyedCutout(img, canvas, 1024);
        }
      }),
    );

    const assetsPromise = Promise.all([
      loadImage(ASSET_URLS.funnel, true).then((img) => {
        if (active && funnelCanvasRef.current) {
          renderKeyedFunnel(img, funnelCanvasRef.current);
        }
      }),
      loadImage(ASSET_URLS.ingr, false),
      loadImage(ASSET_URLS.tins, false),
      loadImage(BRAND_INFO.logoSrc, false),
      ...ingredientPromises,
      ...soapPromises,
    ]);

    Promise.all([fontPromise, assetsPromise])
      .catch(() => {
        // Failsafe timer or caught completion still reveals the stage
      })
      .finally(() => {
        window.clearTimeout(failsafe);
        if (active) setReady(true);
      });

    return () => {
      active = false;
      window.clearTimeout(failsafe);
    };
  }, []);

  // Apply interpolated state to DOM layers (compositor-only transforms + opacity)
  const applyProgress = (p: number) => {
    progressRef.current = p;
    const m = metricsRef.current;
    const s = interpolateState(statesRef.current, p);

    if (stageRef.current) {
      stageRef.current.dataset.state = String(Math.round(p));
    }

    if (scrollHintRef.current) {
      scrollHintRef.current.style.opacity = p < 0.12 ? '1' : '0';
    }
    if (progressBarRef.current) {
      progressBarRef.current.style.transform = `scaleX(${p / 7})`;
    }

    if (bgFieldRef.current) {
      bgFieldRef.current.style.opacity = String(s.bgFieldO);
    }
    if (bgProdRef.current) {
      bgProdRef.current.style.opacity = String(s.bgProdO);
    }

    if (headlineRef.current) {
      const hx = m.ox + s.headline.x * m.u;
      const hy = m.oy + (s.headline.y + s.headline.dy) * m.u;
      headlineRef.current.style.transform = `translate3d(${hx}px, ${hy}px, 0)`;
      headlineRef.current.style.opacity = String(s.headline.o);
    }

    if (blendsRef.current) {
      const bx = m.ox + s.blends.x * m.u;
      const by = m.oy + s.blends.y * m.u;
      blendsRef.current.style.transform = `translate3d(${bx}px, ${by}px, 0) translate(-50%, -50%)`;
      blendsRef.current.style.opacity = String(s.blends.o);
    }

    if (markRef.current) {
      const mx = m.ox + s.mark.x * m.u;
      const my = m.oy + s.mark.y * m.u - m.markSize / 2;
      markRef.current.style.transform = `translate3d(${mx}px, ${my}px, 0) translate(-50%, 0)`;
      markRef.current.style.opacity = String(s.mark.o);
      markRef.current.style.pointerEvents = p >= 6.6 ? 'auto' : 'none';
    }

    if (funnelWrapRef.current) {
      const fx = m.ox + (s.funnel.x - s.funnel.w / 2) * m.u;
      const fy = m.oy + s.funnel.top * m.u;
      funnelWrapRef.current.style.transform = `translate3d(${fx}px, ${fy}px, 0)`;
    }

    for (const id of INGREDIENT_IDS) {
      const el = ingredientCanvasRefs.current[id];
      if (!el) continue;
      const pose = s.ingredients[id];
      el.style.transform = boxTransform(pose, 1, m);
      el.style.opacity = String(pose.o);
    }

    for (const id of LABEL_IDS) {
      const el = labelRefs.current[id];
      if (!el) continue;
      const pose = s.labels[id];
      const lx = m.ox + pose.x * m.u;
      const ly = m.oy + pose.y * m.u;
      el.style.transform = `translate3d(${lx}px, ${ly}px, 0) translate(-50%, -50%)`;
      el.style.opacity = String(pose.o);
    }

    if (dropRef.current) {
      dropRef.current.style.transform = spriteTransform(s.drop, SPRITES.drop, m);
      dropRef.current.style.opacity = String(s.drop.o);
    }

    for (const id of ['p_l', 'p_r'] as const) {
      const el = spriteRefs.current[id];
      if (!el) continue;
      const pose = s.plinths[id];
      el.style.transform = spriteTransform(pose, SPRITES[id], m);
      el.style.opacity = String(pose.o);
    }

    for (const id of SOAP_IDS) {
      const el = soapCanvasRefs.current[id];
      if (!el) continue;
      const pose = s.soaps[id];
      const aspect = SOAP_IMAGES[id].h / SOAP_IMAGES[id].w;
      el.style.transform = boxTransform(pose, aspect, m);
      el.style.opacity = String(pose.o);

      const labelEl = productLabelRefs.current[id];
      if (labelEl) {
        const lp = s.productLabels[id];
        const px = m.ox + lp.x * m.u;
        const py = m.oy + lp.y * m.u;
        labelEl.style.transform = `translate3d(${px}px, ${py}px, 0) translate(-50%, -100%)`;
        labelEl.style.opacity = String(lp.o);
        labelEl.style.pointerEvents = p >= 6.6 ? 'auto' : 'none';
      }
    }
  };

  const scrollToState = (targetState: number, durationSec?: number) => {
    const targetY = targetState * stepPxRef.current;
    const lenis = lenisRef.current;
    if (reducedMotionRef.current || !lenis) {
      programmaticRef.current = false;
      window.scrollTo(0, targetY);
      return;
    }
    const dist = Math.abs(targetState - progressRef.current);
    const dur = durationSec ?? Math.min(1.6, Math.max(0.35, dist * 1.0));
    programmaticRef.current = true;
    lenis.scrollTo(targetY, {
      duration: dur,
      easing: easeOutFigma,
      onComplete: () => {
        programmaticRef.current = false;
      },
    });
  };

  // Recompute frame & states on mount and resize, preserving progress P
  useEffect(() => {
    const syncLayout = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const prevProgress = progressRef.current;

      if (vw !== lastWidthRef.current) {
        stepPxRef.current = Math.max(320, vh);
        lastWidthRef.current = vw;
      }

      const navBottom = navRef.current
        ? navRef.current.getBoundingClientRect().bottom
        : undefined;
      const nextMetrics = computeMetrics(vw, vh, navBottom);
      metricsRef.current = nextMetrics;
      statesRef.current = buildStates(nextMetrics);
      setMetrics(nextMetrics);
      setTrackHeight(7 * stepPxRef.current + vh);

      const nextScroll = prevProgress * stepPxRef.current;
      if (Math.abs(window.scrollY - nextScroll) > 1) {
        window.scrollTo(0, nextScroll);
      }
      requestAnimationFrame(() => {
        const measuredNavBottom = navRef.current
          ? navRef.current.getBoundingClientRect().bottom
          : nextMetrics.navBottomPx;
        const refined = computeMetrics(vw, vh, measuredNavBottom);
        metricsRef.current = refined;
        statesRef.current = buildStates(refined);
        setMetrics(refined);
        applyProgress(prevProgress);
      });
    };

    syncLayout();
    window.addEventListener('resize', syncLayout);
    return () => window.removeEventListener('resize', syncLayout);
  }, []);

  // Main scroll, Lenis, settle-on-release, and keyboard controller
  useEffect(() => {
    let rafId = 0;
    let settleTimer = 0;
    let touchDown = false;
    let lastScrollY = window.scrollY;
    let direction = 1;
    let lastInputKind: 'wheel' | 'scroll' = 'scroll';

    const lenis = reducedMotion
      ? null
      : new Lenis({
          lerp: 0.1,
          smoothWheel: true,
          syncTouch: false,
        });
    lenisRef.current = lenis;

    const clearSettle = () => {
      if (settleTimer) {
        window.clearTimeout(settleTimer);
        settleTimer = 0;
      }
    };

    const runSettle = () => {
      if (touchDown) return;
      const currentScroll = lenis ? lenis.scroll : window.scrollY;
      const p = currentScroll / stepPxRef.current;
      const targetState = computeSettleTarget(p, direction);
      const remaining = Math.abs(targetState - p);
      if (remaining <= 0.0005) return;

      const targetScroll = targetState * stepPxRef.current;
      if (reducedMotionRef.current || !lenis) {
        programmaticRef.current = false;
        window.scrollTo(0, targetScroll);
      } else {
        programmaticRef.current = true;
        lenis.scrollTo(targetScroll, {
          duration: Math.max(0.25, remaining * 1.0),
          easing: easeOutFigma,
          onComplete: () => {
            programmaticRef.current = false;
          },
        });
      }
    };

    const scheduleSettle = (kind: 'wheel' | 'scroll') => {
      lastInputKind = kind;
      clearSettle();
      if (touchDown) return;
      settleTimer = window.setTimeout(() => {
        if (lastInputKind === 'wheel' && lenis) {
          runSettle();
        } else if (!touchDown && !programmaticRef.current) {
          runSettle();
        }
      }, 140);
    };

    const onWheel = (e: WheelEvent) => {
      programmaticRef.current = false;
      if (Math.abs(e.deltaY) > 0) {
        direction = e.deltaY > 0 ? 1 : -1;
      }
      scheduleSettle('wheel');
    };

    const onTouchStart = () => {
      programmaticRef.current = false;
      touchDown = true;
      clearSettle();
    };

    const onTouchEnd = () => {
      touchDown = false;
      scheduleSettle('scroll');
    };

    const onNativeScroll = () => {
      const y = window.scrollY;
      const delta = y - lastScrollY;
      if (Math.abs(delta) > 0.5) {
        direction = delta > 0 ? 1 : -1;
      }
      lastScrollY = y;
      if (!touchDown && !programmaticRef.current) {
        scheduleSettle('scroll');
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const target = computeKeyTarget(progressRef.current, e.key);
      if (target === null) return;
      e.preventDefault();
      clearSettle();
      direction = target >= progressRef.current ? 1 : -1;
      scrollToState(target);
    };

    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchEnd, { passive: true });
    window.addEventListener('scroll', onNativeScroll, { passive: true });
    window.addEventListener('keydown', onKeyDown);

    const tick = (now: number) => {
      if (lenis) {
        lenis.raf(now);
      }
      const currentY = lenis ? lenis.scroll : window.scrollY;
      const p = Math.max(0, Math.min(7, currentY / stepPxRef.current));
      applyProgress(p);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      clearSettle();
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      window.removeEventListener('scroll', onNativeScroll);
      window.removeEventListener('keydown', onKeyDown);
      if (lenis) {
        lenis.destroy();
      }
      lenisRef.current = null;
    };
  }, [reducedMotion]);

  const funPose0 = statesRef.current[0].funnel;
  const navHidden = !ready && !reducedMotion;
  const baseBoxPx = 400 * metrics.u;

  const addSoap = (id: SoapId) => {
    const soap = SOAP_IMAGES[id];
    add({
      variantId: soap.variantId,
      title: `${soap.title} | ${soap.pack}`,
      price: soap.price,
      compareAt: soap.regularPrice,
      image: soap.src,
    });
  };

  return (
    <>
      <div
        id="track"
        aria-hidden="true"
        style={{ width: '1px', height: `${trackHeight}px`, opacity: 0, pointerEvents: 'none' }}
      />

      <nav
        ref={navRef}
        className="ember-nav"
        aria-label="Primary"
        style={{
          paddingLeft: `calc(${metrics.navSidePad}px + env(safe-area-inset-left))`,
          paddingRight: `calc(${metrics.navSidePad}px + env(safe-area-inset-right))`,
          paddingTop: `calc(${metrics.navTopPad}px + env(safe-area-inset-top))`,
          opacity: navHidden ? 0 : 1,
          transform: navHidden ? 'translateY(-10px)' : 'translateY(0)',
        }}
      >
        <a
          href="/"
          className="ember-nav-brand"
          aria-label="Gamanchi's Home"
          onClick={(e) => {
            e.preventDefault();
            scrollToState(0);
          }}
          style={{
            minHeight: '30px',
          }}
        >
          <img
            src={BRAND_INFO.logoSrc}
            alt="Gamanchi's"
            style={{
              height: `${metrics.navLogoH}px`,
              width: 'auto',
              display: 'block',
              objectFit: 'contain',
            }}
          />
        </a>
        <ul
          className="ember-nav-links"
          style={{
            gap: `${metrics.navLinkGap}px`,
          }}
        >
          {NAV_LINKS.map((item) => (
            <li key={item.label}>
              <a
                href={item.href ?? '/'}
                onClick={(e) => {
                  if (item.href) return;
                  e.preventDefault();
                  scrollToState(item.targetState ?? 0);
                }}
                style={{
                  fontSize: `${metrics.navLinkSize}px`,
                  letterSpacing: '0.08em',
                  minHeight: metrics.isPortrait ? '36px' : '28px',
                }}
              >
                {item.label}
              </a>
            </li>
          ))}
          <li style={{ fontSize: `${metrics.navLinkSize}px` }}>
            <CartButton />
          </li>
        </ul>
      </nav>

      <div
        id="stage"
        ref={stageRef}
        data-ready={ready ? 'true' : 'false'}
        data-state="0"
        style={{
          position: 'fixed',
          inset: 0,
          overflow: 'hidden',
          pointerEvents: 'none',
        }}
      >
        {/* Layer 1: Hero sky */}
        <div
          id="bgSky"
          style={{
            position: 'absolute',
            inset: 0,
            background: `linear-gradient(180deg, ${COLORS.sky1} 0%, #f8e2d1 45%, ${COLORS.sky2} 100%)`,
          }}
        />

        {/* Layer 2: Apricot funnel field */}
        <div
          id="bgField"
          ref={bgFieldRef}
          style={{
            position: 'absolute',
            inset: 0,
            background: COLORS.field,
            opacity: 0,
            willChange: 'opacity',
          }}
        />

        {/* Layer 3: Peach product field */}
        <div
          id="bgProd"
          ref={bgProdRef}
          style={{
            position: 'absolute',
            inset: 0,
            background: COLORS.prod,
            opacity: 0,
            willChange: 'opacity',
          }}
        />

        {/* Layer 4 (z: 3): Headline, BLENDS, Wordmark */}
        <h1
          id="headline"
          ref={headlineRef}
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            zIndex: 3,
            margin: 0,
            fontWeight: 400,
            fontSize: `${metrics.headlineSize}px`,
            lineHeight: 0.86,
            letterSpacing: '0.01em',
            color: COLORS.head,
            opacity: 0.92,
            transformOrigin: '0 0',
            willChange: 'transform, opacity',
          }}
        >
          <span
            className="headline-inner"
            style={{
              opacity: navHidden ? 0 : 1,
              transform: navHidden ? 'translate3d(0, 24px, 0)' : 'translate3d(0, 0, 0)',
            }}
          >
            <span
              style={{
                display: 'block',
                fontSize: `${Math.max(10, (metrics.isPortrait ? 11 : 14) * metrics.u)}px`,
                letterSpacing: '0.18em',
                color: COLORS.ink,
                marginBottom: `${10 * metrics.u}px`,
                lineHeight: 1.2,
              }}
            >
              {BRAND_INFO.tagline}
            </span>
            <span style={{ display: 'block' }}>PURELY</span>
            <span style={{ display: 'block' }}>ORGANIC</span>
          </span>
        </h1>

        <div
          id="blends"
          ref={blendsRef}
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            zIndex: 3,
            fontSize: `${metrics.blendsSize}px`,
            lineHeight: 1,
            color: COLORS.white,
            whiteSpace: 'nowrap',
            willChange: 'transform, opacity',
          }}
        >
          BLENDS
        </div>

        <div
          id="mark"
          ref={markRef}
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            zIndex: 20,
            width: `${metrics.isPortrait ? Math.min(metrics.vw - 24, 340) : Math.min(metrics.vw - 80, 680)}px`,
            textAlign: 'center',
            color: COLORS.ink,
            opacity: 0,
            pointerEvents: 'none',
            willChange: 'transform, opacity',
          }}
        >
          <img
            src={BRAND_INFO.logoSrc}
            alt="Gamanchi's — 100% Natural Soaps"
            style={{
              width: `${metrics.markLogoW}px`,
              height: `${metrics.markSize}px`,
              display: 'block',
              margin: '0 auto',
              objectFit: 'contain',
            }}
          />
          <p
            style={{
              margin: `${10 * metrics.u}px auto 0`,
              fontSize: `${Math.max(11, (metrics.isPortrait ? 11.5 : 14.5) * metrics.u)}px`,
              lineHeight: 1.45,
              color: COLORS.ink,
              opacity: 0.9,
              maxWidth: `${metrics.isPortrait ? 316 : 560}px`,
            }}
          >
            {BRAND_INFO.story}
          </p>
          <div
            style={{
              marginTop: `${10 * metrics.u}px`,
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'center',
              alignItems: 'center',
              gap: metrics.isPortrait ? '8px 16px' : '8px 24px',
              fontSize: `${Math.max(10, (metrics.isPortrait ? 10 : 12) * metrics.u)}px`,
              letterSpacing: '0.08em',
            }}
          >
            <a className="gamanchi-link" href={`mailto:${BRAND_INFO.email}`}>
              {BRAND_INFO.email}
            </a>
            <a className="gamanchi-link" href={`tel:${BRAND_INFO.phone.replace(/\s+/g, '')}`}>
              {BRAND_INFO.phone}
            </a>
            <a
              className="gamanchi-link"
              href="#/shop"
              style={{ display: 'inline-flex', minHeight: '28px', alignItems: 'center' }}
            >
              SHOP ALL SOAPS
            </a>
            <a
              className="gamanchi-link"
              href={BRAND_INFO.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              INSTAGRAM ↗
            </a>
          </div>
        </div>

        {/* Layer 6 (z: 5): 5 Botanical ingredient cutouts & labels */}
        {INGREDIENT_IDS.map((id) => (
          <canvas
            key={id}
            id={id}
            ref={(el) => {
              ingredientCanvasRefs.current[id] = el;
            }}
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: `${baseBoxPx}px`,
              height: `${baseBoxPx}px`,
              zIndex: 5,
              willChange: 'transform, opacity',
            }}
          />
        ))}

        {LABEL_IDS.map((id) => (
          <div
            key={id}
            id={id}
            ref={(el) => {
              labelRefs.current[id] = el;
            }}
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              zIndex: 5,
              fontSize: `${metrics.labelSize}px`,
              letterSpacing: '0.06em',
              color: COLORS.ink,
              opacity: 0,
              whiteSpace: 'nowrap',
              willChange: 'transform, opacity',
            }}
          >
            {INGREDIENT_LABELS[id]}
          </div>
        ))}

        {/* Layer 7 (z: 12): Amber drop falling onto horizontal soap */}
        <div
          id="drop"
          ref={dropRef}
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            zIndex: 12,
            opacity: 0,
            willChange: 'transform, opacity',
            ...getSpriteCss(SPRITES.drop, ASSET_URLS.ingr, metrics.u),
          }}
        />

        {/* Layer 8 (z: 7): Glass funnel */}
        <div
          id="funnel"
          ref={funnelWrapRef}
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            zIndex: 7,
            width: `${funPose0.w * metrics.u}px`,
            height: `${funPose0.h * metrics.u}px`,
            willChange: 'transform',
          }}
        >
          <canvas
            ref={funnelCanvasRef}
            style={{ display: 'block', width: '100%', height: '100%' }}
          />
        </div>

        {/* Layer 9: Travertine plinths and two 3D handcrafted botanical soaps */}
        {(['p_l', 'p_r'] as const).map((id) => (
          <div
            key={id}
            id={id}
            ref={(el) => {
              spriteRefs.current[id] = el;
            }}
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              zIndex: 8,
              willChange: 'transform, opacity',
              ...getSpriteCss(SPRITES[id], ASSET_URLS.tins, metrics.u),
            }}
          />
        ))}

        {(['soap_l', 'soap_r'] as const).map((id) => (
          <canvas
            key={id}
            id={id}
            ref={(el) => {
              soapCanvasRefs.current[id] = el;
            }}
            aria-label={SOAP_IMAGES[id].alt}
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: `${baseBoxPx}px`,
              height: `${baseBoxPx * (SOAP_IMAGES[id].h / SOAP_IMAGES[id].w)}px`,
              zIndex: 9,
              filter: 'drop-shadow(0 16px 26px rgba(90, 46, 31, 0.2))',
              willChange: 'transform, opacity',
            }}
          />
        ))}

        {SOAP_IDS.map((id) => {
          const item = SOAP_IMAGES[id];
          return (
            <div
              key={`${id}-label`}
              ref={(el) => {
                productLabelRefs.current[id] = el;
              }}
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                zIndex: 14,
                textAlign: 'center',
                maxWidth: `${metrics.isPortrait ? 118 : 260}px`,
                color: COLORS.ink,
                opacity: 0,
                pointerEvents: 'none',
                willChange: 'transform, opacity',
              }}
            >
              <button
                type="button"
                className="product-buy"
                onClick={() => addSoap(id)}
                aria-label={`Add ${item.title} to cart`}
              >
                <span
                  style={{
                    display: 'block',
                    fontSize: `${Math.max(9.5, (metrics.isPortrait ? 9.5 : 13) * metrics.u)}px`,
                    letterSpacing: '0.09em',
                    lineHeight: 1.25,
                  }}
                >
                  {item.title}
                </span>
                <span
                  style={{
                    display: 'block',
                    marginTop: '2px',
                    fontSize: `${Math.max(9, (metrics.isPortrait ? 9 : 11.5) * metrics.u)}px`,
                    opacity: 0.85,
                  }}
                >
                  {formatPrice(item.price)}{' '}
                  <span style={{ textDecoration: 'line-through', opacity: 0.55 }}>
                    {formatPrice(item.regularPrice)}
                  </span>{' '}
                  <span className="product-buy-cta">· ADD TO CART +</span>
                </span>
              </button>
            </div>
          );
        })}

      </div>

      <div ref={scrollHintRef} className="scroll-hint" aria-hidden="true">
        SCROLL TO EXPLORE <span aria-hidden="true">↓</span>
      </div>

      <div className="story-progress" aria-hidden="true">
        <div ref={progressBarRef} className="story-progress-fill" />
      </div>
    </>
  );
}
