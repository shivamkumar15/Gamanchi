import {
  BRAND_INFO,
  clamp,
  FUNNEL_CROP,
  IngredientId,
  LabelId,
  lerp,
  SHEET_DIMS,
  SOAP_IMAGES,
  SoapId,
  SPRITES,
  SpriteBox,
} from './emberleaf-data';

export interface FrameMetrics {
  vw: number;
  vh: number;
  isPortrait: boolean;
  W: number;
  H: number;
  u: number;
  ox: number;
  oy: number;
  spread: number;
  BELOW: number;
  ABOVE: number;
  navSidePad: number;
  navTopPad: number;
  navLogoH: number;
  navLinkSize: number;
  navLinkGap: number;
  navBottomPx: number;
  headlineSize: number;
  blendsSize: number;
  markLogoW: number;
  markSize: number;
  labelSize: number;
}

export interface TransformPose {
  x: number;
  y: number;
  w: number;
  r: number;
  o: number;
}

export interface TextPose {
  x: number;
  y: number;
  o: number;
}

export interface StoryState {
  bgFieldO: number;
  bgProdO: number;
  headline: { x: number; y: number; dy: number; o: number };
  blends: TextPose;
  mark: TextPose;
  funnel: { x: number; top: number; w: number; h: number };
  ingredients: Record<IngredientId, TransformPose>;
  labels: Record<LabelId, TextPose>;
  drop: TransformPose;
  soaps: Record<SoapId, TransformPose>;
  productLabels: Record<SoapId, TextPose>;
  plinths: Record<'p_l' | 'p_r', TransformPose>;
}

export function sx(x: number, W: number, spread: number): number {
  return W / 2 + (x - W / 2) * spread;
}

export function computeMetrics(vw: number, vh: number, measuredNavBottomPx?: number): FrameMetrics {
  const safeVw = Math.max(1, vw);
  const safeVh = Math.max(1, vh);
  const isPortrait = safeVw / safeVh < 0.9;
  const W = isPortrait ? 390 : 1440;
  const H = isPortrait ? 844 : 900;
  const u = Math.min(safeVw / W, safeVh / H);
  const ox = (safeVw - W * u) / 2;
  const oy = (safeVh - H * u) / 2;
  const spread = isPortrait ? clamp(((safeVw / u) / 390) * 0.92, 1, 1.55) : 1;
  const BELOW = (safeVh - oy) / u;
  const ABOVE = -oy / u;

  const n = Math.min(safeVw / 1440, safeVh / 900);
  const navSidePad = isPortrait ? Math.max(16, safeVw * 0.055) : Math.max(16, (78 * safeVw) / 1440);
  const navTopPad = isPortrait ? Math.max(12, 16 * u) : Math.max(12, 24 * n);
  const navLogoH = isPortrait ? Math.max(30, 36 * u) : Math.max(32, 44 * n);
  const navLinkSize = isPortrait ? Math.max(11, 11 * u) : Math.max(11, 14 * n);
  const navLinkGap = isPortrait ? 8 : Math.max(14, 36 * n);
  const estimatedNavBottom = isPortrait
    ? navTopPad + navLogoH + 6 + Math.max(28, navLinkSize * 1.2)
    : navTopPad + navLogoH;
  const navBottomPx = measuredNavBottomPx ?? estimatedNavBottom;
  const markLogoW = (isPortrait ? 168 : 250) * u;

  return {
    vw: safeVw,
    vh: safeVh,
    isPortrait,
    W,
    H,
    u,
    ox,
    oy,
    spread,
    BELOW,
    ABOVE,
    navSidePad,
    navTopPad,
    navLogoH,
    navLinkSize,
    navLinkGap,
    navBottomPx,
    headlineSize: (isPortrait ? 72 : 148) * u,
    blendsSize: (isPortrait ? 84 : 252) * u,
    markLogoW,
    markSize: markLogoW / BRAND_INFO.logoAspect,
    labelSize: Math.max(11, (isPortrait ? 14 : 22) * u),
  };
}

export function buildStates(m: FrameMetrics): StoryState[] {
  const { isPortrait, W, H, u, oy, spread, BELOW, ABOVE, navBottomPx } = m;
  const X = (x: number) => sx(x, W, spread);

  const down = BELOW + 40;

  // Headline
  const headX = isPortrait ? X(22) : 92;
  const headY = isPortrait ? 252 : 196;

  // Grid positions (State 1): 3-over-2 on DESK, 2-2-1 on PORT
  const gridItems: Record<IngredientId, { x: number; y: number; ly: number; w: number }> = isPortrait
    ? {
        i_haldi: { x: X(105), y: 232, ly: 140, w: 150 },
        i_tulsi: { x: X(285), y: 232, ly: 140, w: 154 },
        i_kesar: { x: X(105), y: 440, ly: 348, w: 144 },
        i_sandal: { x: X(285), y: 440, ly: 348, w: 150 },
        i_neem: { x: X(195), y: 648, ly: 556, w: 154 },
      }
    : {
        i_haldi: { x: 292, y: 355, ly: 188, w: 255 },
        i_tulsi: { x: 720, y: 355, ly: 188, w: 260 },
        i_kesar: { x: 1150, y: 355, ly: 188, w: 240 },
        i_sandal: { x: 506, y: 712, ly: 548, w: 255 },
        i_neem: { x: 934, y: 712, ly: 548, w: 260 },
      };

  // Hero positions (State 0)
  const heroIngr: Record<IngredientId, TransformPose> = isPortrait
    ? {
        i_tulsi: { x: X(74), y: 455, w: 78, r: -8, o: 1 },
        i_neem: { x: X(305), y: 435, w: 78, r: 8, o: 1 },
        i_kesar: { x: X(185), y: 530, w: 74, r: -4, o: 1 },
        i_haldi: { x: X(315), y: 585, w: 80, r: 6, o: 1 },
        i_sandal: { x: X(110), y: 625, w: 78, r: -6, o: 1 },
      }
    : {
        i_tulsi: { x: 300, y: 555, w: 128, r: -8, o: 1 },
        i_neem: { x: 1035, y: 520, w: 126, r: 8, o: 1 },
        i_kesar: { x: 585, y: 628, w: 118, r: -4, o: 1 },
        i_haldi: { x: 1205, y: 615, w: 130, r: 6, o: 1 },
        i_sandal: { x: 840, y: 585, w: 126, r: -6, o: 1 },
      };

  // Gather positions (State 2)
  const gatherCx = isPortrait ? 195 : 720;
  const gatherCy = isPortrait ? 190 : 175;
  const gatherIngr: Record<IngredientId, TransformPose> = isPortrait
    ? {
        i_haldi: { x: gatherCx - 68, y: gatherCy - 12, w: 100, r: -10, o: 1 },
        i_tulsi: { x: gatherCx + 6, y: gatherCy - 32, w: 108, r: 4, o: 1 },
        i_kesar: { x: gatherCx + 72, y: gatherCy - 3, w: 94, r: 12, o: 1 },
        i_sandal: { x: gatherCx - 32, y: gatherCy + 32, w: 100, r: -14, o: 1 },
        i_neem: { x: gatherCx + 42, y: gatherCy + 34, w: 100, r: 10, o: 1 },
      }
    : {
        i_haldi: { x: gatherCx - 115, y: gatherCy - 22, w: 165, r: -10, o: 1 },
        i_tulsi: { x: gatherCx + 8, y: gatherCy - 52, w: 175, r: 4, o: 1 },
        i_kesar: { x: gatherCx + 120, y: gatherCy - 5, w: 155, r: 12, o: 1 },
        i_sandal: { x: gatherCx - 52, y: gatherCy + 52, w: 165, r: -14, o: 1 },
        i_neem: { x: gatherCx + 68, y: gatherCy + 54, w: 165, r: 10, o: 1 },
      };

  // Inside funnel (State 3)
  const inFunnelIngr: Record<IngredientId, TransformPose> = isPortrait
    ? {
        i_tulsi: { x: 152, y: 204, w: 94, r: -8, o: 1 },
        i_neem: { x: 238, y: 202, w: 96, r: 6, o: 1 },
        i_sandal: { x: 164, y: 262, w: 88, r: -14, o: 1 },
        i_haldi: { x: 228, y: 266, w: 86, r: 8, o: 1 },
        i_kesar: { x: 195, y: 330, w: 78, r: 0, o: 1 },
      }
    : {
        i_tulsi: { x: 642, y: 182, w: 170, r: -8, o: 1 },
        i_neem: { x: 800, y: 180, w: 172, r: 6, o: 1 },
        i_sandal: { x: 668, y: 268, w: 158, r: -14, o: 1 },
        i_haldi: { x: 782, y: 274, w: 154, r: 8, o: 1 },
        i_kesar: { x: 722, y: 368, w: 138, r: 0, o: 1 },
      };

  // Funnel dimensions & positions
  const funW = isPortrait ? 330 : 483;
  const funH = funW * (FUNNEL_CROP.h / FUNNEL_CROP.w);
  const funTop2 = isPortrait ? 640 : 660;
  const funTop3 = isPortrait ? 150 : 89;
  const shift4 = isPortrait ? -330 : -560;
  const shift5 = isPortrait ? -610 : -810;
  const funTopGone = Math.min(funTop3 + shift5 - 0.4 * funH, ABOVE - funH - 40);

  // BLENDS positions
  const blendsFs = isPortrait ? 84 : 252;
  const blendsWaitY = Math.max(isPortrait ? 960 : 1080, BELOW + blendsFs * 0.7);
  const blendsY3 = isPortrait ? 548 : 600;
  const blendsY5 = Math.min(blendsY3 + shift5 - 300, ABOVE - blendsFs);

  // Drop dimensions & positions
  const dropW = isPortrait ? 22 : 34;
  const dropH = dropW * (SPRITES.drop.h / SPRITES.drop.w);
  const spout3 = funTop3 + funH;
  const spout4 = funTop3 + funH + shift4;

  // Big horizontal 3D center soap catching the drop naturally (State 5 & 6)
  const soapAspect = SOAP_IMAGES.soap_l.h / SOAP_IMAGES.soap_l.w; // 0.75 (4:3 horizontal)
  const bigSoapW = isPortrait ? 340 : 620;
  const bigSoapH = bigSoapW * soapAspect;
  const bigSoapTop = isPortrait ? 470 : 440;
  const bigSoapCenterY = bigSoapTop + bigSoapH / 2;
  // Drop lands naturally on the upward-facing botanical leaf top surface
  const soapDropTargetY = bigSoapTop + 0.42 * bigSoapH;

  // Final row (State 7): Two handcrafted 3D soap bars on travertine plinths
  const rowX = isPortrait ? [X(76), X(314)] : [420, 1020];
  const rowPlinthTop = isPortrait ? [620, 620] : [600, 600];
  const rowPlinthW = isPortrait ? [184, 184] : [420, 420];
  const rowSoapW = isPortrait ? [168, 168] : [390, 390];

  function makeRow(offsetY: number) {
    const pKeys = ['p_l', 'p_r'] as const;
    const sKeys: readonly SoapId[] = ['soap_l', 'soap_r'];
    const plinths = {} as Record<'p_l' | 'p_r', TransformPose>;
    const soaps = {} as Record<SoapId, TransformPose>;

    for (let i = 0; i < 2; i++) {
      const pk = pKeys[i];
      const sk = sKeys[i];
      const x = rowX[i];
      const pTop = rowPlinthTop[i] + offsetY;
      const pW = rowPlinthW[i];
      const pH = pW * (SPRITES[pk].h / SPRITES[pk].w);
      plinths[pk] = { x, y: pTop + pH / 2, w: pW, r: 0, o: 1 };

      const sW = rowSoapW[i];
      const sH = sW * (SOAP_IMAGES[sk].h / SOAP_IMAGES[sk].w);
      // Seat the 3/4 horizontal soap bar onto the travertine top plane (~14% transparent bottom margin)
      const topInset = isPortrait ? 18 : 34;
      const sBottom = pTop + topInset + 0.14 * sH;
      soaps[sk] = {
        x,
        y: sBottom - sH / 2,
        w: sW,
        r: 0,
        o: 1,
      };
    }

    return { plinths, soaps };
  }

  const minPlinthTop = Math.min(...rowPlinthTop);
  const maxSoapH = Math.max(...rowSoapW) * soapAspect;
  const goneRise = BELOW - minPlinthTop + maxSoapH + 60;
  const lowRise = (isPortrait ? 300 : 420) + Math.max(0, BELOW - H);

  const goneRow = makeRow(goneRise);
  const lowRow = makeRow(lowRise);
  const finalRow = makeRow(0);

  // Wordmark logo + brand story block (State 7)
  const markH = (isPortrait ? 168 : 250) / BRAND_INFO.logoAspect;
  const markY7 = Math.max(
    isPortrait ? 166 : 168,
    (navBottomPx + 14 - oy) / u + markH * 0.5,
  );

  function makeProductLabels(dy: number, o: number): Record<SoapId, TextPose> {
    const top = (sk: SoapId) =>
      finalRow.soaps[sk].y - (finalRow.soaps[sk].w * soapAspect) / 2;
    const labelDy = isPortrait ? 12 : 4;
    return {
      soap_l: { x: rowX[0], y: top('soap_l') - labelDy + dy, o },
      soap_r: { x: rowX[1], y: top('soap_r') - labelDy + dy, o },
    };
  }

  const hiddenProductLabels = makeProductLabels(18, 0);
  const shownProductLabels = makeProductLabels(0, 1);

  function makeLabels(dy: number, o: number): Record<LabelId, TextPose> {
    return {
      t_haldi: { x: gridItems.i_haldi.x, y: gridItems.i_haldi.ly + dy, o },
      t_tulsi: { x: gridItems.i_tulsi.x, y: gridItems.i_tulsi.ly + dy, o },
      t_kesar: { x: gridItems.i_kesar.x, y: gridItems.i_kesar.ly + dy, o },
      t_sandal: { x: gridItems.i_sandal.x, y: gridItems.i_sandal.ly + dy, o },
      t_neem: { x: gridItems.i_neem.x, y: gridItems.i_neem.ly + dy, o },
    };
  }

  function makeGridIngredients(): Record<IngredientId, TransformPose> {
    return {
      i_haldi: { x: gridItems.i_haldi.x, y: gridItems.i_haldi.y, w: gridItems.i_haldi.w, r: 0, o: 1 },
      i_tulsi: { x: gridItems.i_tulsi.x, y: gridItems.i_tulsi.y, w: gridItems.i_tulsi.w, r: 0, o: 1 },
      i_kesar: { x: gridItems.i_kesar.x, y: gridItems.i_kesar.y, w: gridItems.i_kesar.w, r: 0, o: 1 },
      i_sandal: { x: gridItems.i_sandal.x, y: gridItems.i_sandal.y, w: gridItems.i_sandal.w, r: 0, o: 1 },
      i_neem: { x: gridItems.i_neem.x, y: gridItems.i_neem.y, w: gridItems.i_neem.w, r: 0, o: 1 },
    };
  }

  function shiftIngr(
    src: Record<IngredientId, TransformPose>,
    dy: number,
    o: number,
  ): Record<IngredientId, TransformPose> {
    return {
      i_haldi: { ...src.i_haldi, y: src.i_haldi.y + dy, o },
      i_tulsi: { ...src.i_tulsi, y: src.i_tulsi.y + dy, o },
      i_kesar: { ...src.i_kesar, y: src.i_kesar.y + dy, o },
      i_sandal: { ...src.i_sandal, y: src.i_sandal.y + dy, o },
      i_neem: { ...src.i_neem, y: src.i_neem.y + dy, o },
    };
  }

  const ingr4 = shiftIngr(inFunnelIngr, shift4, 1);
  const ingr5 = shiftIngr(inFunnelIngr, shift5 - 200, 0);

  const bigSoapPose: TransformPose = {
    x: W / 2,
    y: bigSoapCenterY,
    w: bigSoapW,
    r: 0,
    o: 1,
  };

  // State 0: hero
  const s0: StoryState = {
    bgFieldO: 0,
    bgProdO: 0,
    headline: { x: headX, y: headY, dy: 0, o: 0.92 },
    blends: { x: W / 2, y: blendsWaitY, o: 1 },
    mark: { x: W / 2, y: markY7 - 18, o: 0 },
    funnel: { x: W / 2, top: BELOW + 60, w: funW, h: funH },
    ingredients: heroIngr,
    labels: makeLabels(24, 0),
    drop: { x: W / 2, y: BELOW + 60 + funH - 0.2 * dropH, w: dropW * 0.35, r: 0, o: 0 },
    soaps: { soap_l: goneRow.soaps.soap_l, soap_r: goneRow.soaps.soap_r },
    productLabels: hiddenProductLabels,
    plinths: goneRow.plinths,
  };

  // State 1: ingredient grid
  const s1: StoryState = {
    bgFieldO: 0,
    bgProdO: 0,
    headline: { x: headX, y: headY, dy: down, o: 0.92 },
    blends: { x: W / 2, y: blendsWaitY, o: 1 },
    mark: { x: W / 2, y: markY7 - 18, o: 0 },
    funnel: { x: W / 2, top: BELOW + 60, w: funW, h: funH },
    ingredients: makeGridIngredients(),
    labels: makeLabels(0, 1),
    drop: { x: W / 2, y: BELOW + 60 + funH - 0.2 * dropH, w: dropW * 0.35, r: 0, o: 0 },
    soaps: { soap_l: goneRow.soaps.soap_l, soap_r: goneRow.soaps.soap_r },
    productLabels: hiddenProductLabels,
    plinths: goneRow.plinths,
  };

  // State 2: gather
  const s2: StoryState = {
    bgFieldO: 1,
    bgProdO: 0,
    headline: { x: headX, y: headY, dy: down, o: 0.92 },
    blends: { x: W / 2, y: blendsWaitY, o: 1 },
    mark: { x: W / 2, y: markY7 - 18, o: 0 },
    funnel: { x: W / 2, top: funTop2, w: funW, h: funH },
    ingredients: gatherIngr,
    labels: makeLabels(-14, 0),
    drop: { x: W / 2, y: funTop2 + funH - 0.2 * dropH, w: dropW * 0.35, r: 0, o: 0 },
    soaps: { soap_l: goneRow.soaps.soap_l, soap_r: goneRow.soaps.soap_r },
    productLabels: hiddenProductLabels,
    plinths: goneRow.plinths,
  };

  // State 3: funnel / BLENDS
  const s3: StoryState = {
    bgFieldO: 1,
    bgProdO: 0,
    headline: { x: headX, y: headY, dy: down, o: 0.92 },
    blends: { x: W / 2, y: blendsY3, o: 1 },
    mark: { x: W / 2, y: markY7 - 18, o: 0 },
    funnel: { x: W / 2, top: funTop3, w: funW, h: funH },
    ingredients: inFunnelIngr,
    labels: makeLabels(-14, 0),
    drop: { x: W / 2, y: spout3 - 0.2 * dropH, w: dropW * 0.35, r: 0, o: 0 },
    soaps: { soap_l: goneRow.soaps.soap_l, soap_r: goneRow.soaps.soap_r },
    productLabels: hiddenProductLabels,
    plinths: goneRow.plinths,
  };

  // State 4: drip
  const s4: StoryState = {
    bgFieldO: 1,
    bgProdO: 0,
    headline: { x: headX, y: headY, dy: down, o: 0.92 },
    blends: { x: W / 2, y: blendsY3 + shift4, o: 1 },
    mark: { x: W / 2, y: markY7 - 18, o: 0 },
    funnel: { x: W / 2, top: funTop3 + shift4, w: funW, h: funH },
    ingredients: ingr4,
    labels: makeLabels(-14, 0),
    drop: { x: W / 2, y: spout4 + dropH * 0.5, w: dropW, r: 0, o: 1 },
    soaps: { soap_l: goneRow.soaps.soap_l, soap_r: goneRow.soaps.soap_r },
    productLabels: hiddenProductLabels,
    plinths: goneRow.plinths,
  };

  // State 5: horizontal soap catches the drop naturally
  const s5: StoryState = {
    bgFieldO: 0,
    bgProdO: 1,
    headline: { x: headX, y: headY, dy: down, o: 0.92 },
    blends: { x: W / 2, y: blendsY5, o: 0 },
    mark: { x: W / 2, y: markY7 - 18, o: 0 },
    funnel: { x: W / 2, top: funTopGone, w: funW, h: funH },
    ingredients: ingr5,
    labels: makeLabels(-14, 0),
    drop: { x: W / 2, y: soapDropTargetY, w: dropW * 0.8, r: 0, o: 0 },
    soaps: { soap_l: bigSoapPose, soap_r: goneRow.soaps.soap_r },
    productLabels: hiddenProductLabels,
    plinths: goneRow.plinths,
  };

  // State 6: side soaps & plinths peek in while center soap stays in place
  const s6: StoryState = {
    bgFieldO: 0,
    bgProdO: 1,
    headline: { x: headX, y: headY, dy: down, o: 0.92 },
    blends: { x: W / 2, y: blendsY5, o: 0 },
    mark: { x: W / 2, y: markY7 - 18, o: 0 },
    funnel: { x: W / 2, top: funTopGone, w: funW, h: funH },
    ingredients: ingr5,
    labels: makeLabels(-14, 0),
    drop: { x: W / 2, y: soapDropTargetY, w: dropW * 0.8, r: 0, o: 0 },
    soaps: { soap_l: lowRow.soaps.soap_l, soap_r: lowRow.soaps.soap_r },
    productLabels: hiddenProductLabels,
    plinths: lowRow.plinths,
  };

  // State 7: two-soap product lineup on travertine plinths
  const s7: StoryState = {
    bgFieldO: 0,
    bgProdO: 1,
    headline: { x: headX, y: headY, dy: down, o: 0.92 },
    blends: { x: W / 2, y: blendsY5, o: 0 },
    mark: { x: W / 2, y: markY7, o: 1 },
    funnel: { x: W / 2, top: funTopGone, w: funW, h: funH },
    ingredients: ingr5,
    labels: makeLabels(-14, 0),
    drop: { x: W / 2, y: soapDropTargetY, w: dropW * 0.8, r: 0, o: 0 },
    soaps: finalRow.soaps,
    productLabels: shownProductLabels,
    plinths: finalRow.plinths,
  };

  return [s0, s1, s2, s3, s4, s5, s6, s7];
}

function lerpPose(a: TransformPose, b: TransformPose, t: number): TransformPose {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    w: lerp(a.w, b.w, t),
    r: lerp(a.r, b.r, t),
    o: lerp(a.o, b.o, t),
  };
}

function lerpText(a: TextPose, b: TextPose, t: number): TextPose {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    o: lerp(a.o, b.o, t),
  };
}

export function interpolateState(states: StoryState[], progress: number): StoryState {
  const p = clamp(progress, 0, 7);
  const idx = Math.min(6, Math.floor(p));
  const t = p - idx;
  const a = states[idx];
  const b = states[idx + 1];

  return {
    bgFieldO: lerp(a.bgFieldO, b.bgFieldO, t),
    bgProdO: lerp(a.bgProdO, b.bgProdO, t),
    headline: {
      x: lerp(a.headline.x, b.headline.x, t),
      y: lerp(a.headline.y, b.headline.y, t),
      dy: lerp(a.headline.dy, b.headline.dy, t),
      o: lerp(a.headline.o, b.headline.o, t),
    },
    blends: lerpText(a.blends, b.blends, t),
    mark: lerpText(a.mark, b.mark, t),
    funnel: {
      x: lerp(a.funnel.x, b.funnel.x, t),
      top: lerp(a.funnel.top, b.funnel.top, t),
      w: lerp(a.funnel.w, b.funnel.w, t),
      h: lerp(a.funnel.h, b.funnel.h, t),
    },
    ingredients: {
      i_haldi: lerpPose(a.ingredients.i_haldi, b.ingredients.i_haldi, t),
      i_tulsi: lerpPose(a.ingredients.i_tulsi, b.ingredients.i_tulsi, t),
      i_kesar: lerpPose(a.ingredients.i_kesar, b.ingredients.i_kesar, t),
      i_sandal: lerpPose(a.ingredients.i_sandal, b.ingredients.i_sandal, t),
      i_neem: lerpPose(a.ingredients.i_neem, b.ingredients.i_neem, t),
    },
    labels: {
      t_haldi: lerpText(a.labels.t_haldi, b.labels.t_haldi, t),
      t_tulsi: lerpText(a.labels.t_tulsi, b.labels.t_tulsi, t),
      t_kesar: lerpText(a.labels.t_kesar, b.labels.t_kesar, t),
      t_sandal: lerpText(a.labels.t_sandal, b.labels.t_sandal, t),
      t_neem: lerpText(a.labels.t_neem, b.labels.t_neem, t),
    },
    drop: lerpPose(a.drop, b.drop, t),
    soaps: {
      soap_l: lerpPose(a.soaps.soap_l, b.soaps.soap_l, t),
      soap_r: lerpPose(a.soaps.soap_r, b.soaps.soap_r, t),
    },
    productLabels: {
      soap_l: lerpText(a.productLabels.soap_l, b.productLabels.soap_l, t),
      soap_r: lerpText(a.productLabels.soap_r, b.productLabels.soap_r, t),
    },
    plinths: {
      p_l: lerpPose(a.plinths.p_l, b.plinths.p_l, t),
      p_r: lerpPose(a.plinths.p_r, b.plinths.p_r, t),
    },
  };
}

export function getSpriteCss(box: SpriteBox, sheetUrl: string, u: number) {
  const { W, H } = SHEET_DIMS[box.sheet];
  const aspect = box.h / box.w;
  const baseW = 400 * u;
  const baseH = baseW * aspect;
  return {
    width: `${baseW}px`,
    height: `${baseH}px`,
    backgroundImage: `url("${sheetUrl}")`,
    backgroundSize: `${(W / box.w) * 100}% ${(H / box.h) * 100}%`,
    backgroundPosition: `${(box.x / (W - box.w)) * 100}% ${(box.y / (H - box.h)) * 100}%`,
    backgroundRepeat: 'no-repeat' as const,
  };
}

export function boxTransform(
  pose: TransformPose,
  aspect: number,
  m: FrameMetrics,
  flipX = false,
): string {
  const baseW = 400 * m.u;
  const baseH = baseW * aspect;
  const px = m.ox + pose.x * m.u;
  const py = m.oy + pose.y * m.u;
  const s = pose.w / 400;
  const sxScale = flipX ? -s : s;
  return `translate3d(${px - baseW / 2}px, ${py - baseH / 2}px, 0) rotate(${pose.r}deg) scale(${sxScale}, ${s})`;
}

export function spriteTransform(
  pose: TransformPose,
  box: SpriteBox,
  m: FrameMetrics,
): string {
  return boxTransform(pose, box.h / box.w, m, Boolean(box.flipX));
}

export function computeSettleTarget(progress: number, direction: number): number {
  const p = clamp(progress, 0, 7);
  const floor = Math.floor(p);
  const ceil = Math.ceil(p);
  const frac = p - floor;
  if (frac < 1e-4 || frac > 1 - 1e-4) {
    return Math.round(p);
  }
  if (direction >= 0) {
    return clamp(frac > 0.12 ? ceil : floor, 0, 7);
  }
  return clamp(frac < 0.88 ? floor : ceil, 0, 7);
}

export function computeKeyTarget(progress: number, key: string): number | null {
  const p = clamp(progress, 0, 7);
  switch (key) {
    case 'ArrowDown':
    case 'PageDown':
    case ' ':
      return Math.min(7, Math.floor(p + 0.01) + 1);
    case 'ArrowUp':
    case 'PageUp':
      return Math.max(0, Math.ceil(p - 0.01) - 1);
    case 'Home':
      return 0;
    case 'End':
      return 7;
    default:
      return null;
  }
}
