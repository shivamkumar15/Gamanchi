import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ASSET_URLS,
  easeOutFigma,
  INGREDIENT_LABELS,
  SOAP_IMAGES,
  SoapId,
  SPRITES,
} from './emberleaf-data';
import {
  buildStates,
  computeKeyTarget,
  computeMetrics,
  computeSettleTarget,
  getSpriteCss,
  interpolateState,
} from './emberleaf-layout';
import {
  applyBackdropKeyPixels,
  applyBorderShadowKeyPixels,
  applyWhiteKeyPixels,
  sampleAveragePatch,
} from './canvas-keys';

test('asset URLs use Higgsfield proxy with encoded URLs', () => {
  assert.ok(ASSET_URLS.ingr.startsWith('https://images.higgs.ai/?default=1&output=webp&url='));
  assert.ok(ASSET_URLS.tins.includes('&w=2048&q=85'));
  assert.ok(ASSET_URLS.funnel.includes('&w=1440&q=85'));
});

test('ingredients list includes haldi, tulsi, kesar, red sandalwood, and neem', () => {
  assert.deepEqual(Object.values(INGREDIENT_LABELS), [
    'HALDI',
    'TULSI',
    'KESAR',
    'RED SANDALWOOD',
    'NEEM',
  ]);
});

test('no soap or plinth is visible before its reveal state on any aspect ratio', () => {
  for (const [vw, vh] of [
    [1440, 900],
    [2560, 1440],
    [1200, 1000],
    [390, 844],
    [320, 568],
    [768, 1024],
    [844, 390],
  ]) {
    const m = computeMetrics(vw, vh);
    const states = buildStates(m);

    // States 0..4: all soaps and plinths are off-screen
    for (let s = 0; s <= 4; s++) {
      const st = states[s];
      for (const key of ['soap_l', 'soap_r'] as SoapId[]) {
        const pose = st.soaps[key];
        const aspect = SOAP_IMAGES[key].h / SOAP_IMAGES[key].w;
        const top = m.oy + (pose.y - (pose.w * aspect) / 2) * m.u;
        assert.ok(top >= vh, `State ${s} ${key} top (${top}) >= vh (${vh}) on ${vw}x${vh}`);
      }
      for (const [key, pose] of Object.entries(st.plinths)) {
        const box = SPRITES[key as keyof typeof SPRITES];
        const top = m.oy + (pose.y - (pose.w * (box.h / box.w)) / 2) * m.u;
        assert.ok(top >= vh, `State ${s} ${key} top (${top}) >= vh (${vh}) on ${vw}x${vh}`);
      }
    }

    // State 5: drop lands inside horizontal soap face, and the other soap stays off-screen
    const s5 = states[5];
    const lAspect = SOAP_IMAGES.soap_l.h / SOAP_IMAGES.soap_l.w;
    const soapTop5 = s5.soaps.soap_l.y - (s5.soaps.soap_l.w * lAspect) / 2;
    const soapBottom5 = s5.soaps.soap_l.y + (s5.soaps.soap_l.w * lAspect) / 2;
    assert.ok(s5.drop.y > soapTop5 && s5.drop.y < soapBottom5);

    const rPose = s5.soaps.soap_r;
    const rAspect = SOAP_IMAGES.soap_r.h / SOAP_IMAGES.soap_r.w;
    const rTop = m.oy + (rPose.y - (rPose.w * rAspect) / 2) * m.u;
    assert.ok(rTop >= vh, `State 5 soap_r top (${rTop}) >= vh (${vh})`);
  }
});

test('Gamanchis logo and product labels in state 7 never overlap nav or soaps', () => {
  for (const [vw, vh] of [
    [1440, 900],
    [2560, 1440],
    [390, 844],
    [320, 568],
    [844, 390],
  ]) {
    const m = computeMetrics(vw, vh);
    const states = buildStates(m);
    const s7 = states[7];
    const markTopPx = m.oy + s7.mark.y * m.u - m.markSize * 0.5;
    assert.ok(markTopPx >= m.navBottomPx, `State 7 markTop (${markTopPx}) >= navBottom (${m.navBottomPx}) on ${vw}x${vh}`);
    for (const id of ['soap_l', 'soap_r'] as SoapId[]) {
      const soapPose = s7.soaps[id];
      const soapAspect = SOAP_IMAGES[id].h / SOAP_IMAGES[id].w;
      const soapTopY = soapPose.y - (soapPose.w * soapAspect) / 2;
      assert.ok(s7.productLabels[id].y <= soapTopY, `State 7 label ${id} above soap top`);
    }
  }
});

test('state interpolation preserves endpoints and midpoints', () => {
  const m = computeMetrics(1440, 900);
  const states = buildStates(m);
  const mid = interpolateState(states, 2.5);
  assert.equal(mid.bgFieldO, 1);
  assert.equal(mid.bgProdO, 0);
  assert.equal(mid.funnel.top, (states[2].funnel.top + states[3].funnel.top) / 2);

  const end = interpolateState(states, 7);
  assert.equal(end.mark.o, 1);
  assert.equal(end.bgProdO, 1);
});

test('settle target uses 12% directional threshold', () => {
  assert.equal(computeSettleTarget(1.10, 1), 1);
  assert.equal(computeSettleTarget(1.13, 1), 2);
  assert.equal(computeSettleTarget(1.90, -1), 2);
  assert.equal(computeSettleTarget(1.87, -1), 1);
  assert.equal(computeSettleTarget(0, -1), 0);
  assert.equal(computeSettleTarget(7, 1), 7);
});

test('keyboard target handles arrows, page keys, space, home, end', () => {
  assert.equal(computeKeyTarget(0, 'ArrowDown'), 1);
  assert.equal(computeKeyTarget(2.5, 'PageDown'), 3);
  assert.equal(computeKeyTarget(2.5, ' '), 3);
  assert.equal(computeKeyTarget(2.5, 'ArrowUp'), 2);
  assert.equal(computeKeyTarget(2.0, 'PageUp'), 1);
  assert.equal(computeKeyTarget(4.2, 'Home'), 0);
  assert.equal(computeKeyTarget(1.2, 'End'), 7);
  assert.equal(computeKeyTarget(1.2, 'KeyA'), null);
});

test('sprite CSS and cubic-bezier endpoints are accurate', () => {
  const css = getSpriteCss(SPRITES.p_l, ASSET_URLS.tins, 1);
  assert.equal(css.width, '400px');
  assert.equal(css.backgroundRepeat, 'no-repeat');
  assert.equal(easeOutFigma(0), 0);
  assert.equal(easeOutFigma(1), 1);
  assert.ok(easeOutFigma(0.5) > 0.65);
});

test('white key turns pure white transparent and keeps dark pixels opaque', () => {
  const buf = new Uint8ClampedArray([
    255, 255, 255, 255,
    250, 250, 250, 255,
    100, 60, 30, 255,
  ]);
  applyWhiteKeyPixels(buf);
  assert.equal(buf[3], 0);
  assert.equal(buf[7], 0);
  assert.equal(buf[11], 255);
  assert.equal(buf[8], 100);
});

test('funnel backdrop key removes flat apricot backdrop and preserves bright rim', () => {
  const patch = new Uint8ClampedArray(24 * 24 * 4);
  for (let i = 0; i < patch.length; i += 4) {
    patch[i] = 233;
    patch[i + 1] = 161;
    patch[i + 2] = 124;
    patch[i + 3] = 255;
  }
  const avg = sampleAveragePatch(patch, 24, 24, 0, 0, 24);
  assert.deepEqual(avg, [233, 161, 124]);

  const pixels = new Uint8ClampedArray([
    233, 161, 124, 255,
    255, 250, 245, 255,
  ]);
  applyBackdropKeyPixels(pixels, avg);
  assert.equal(pixels[3], 0);
  assert.equal(pixels[7], 255);
});

test('border shadow key clears connected pale gray shadow without affecting interior highlights', () => {
  // 5x5 grid: border = pale gray shadow (215, 214, 212), ring 1 = opaque soap (140, 80, 40), center (2,2) = light interior highlight (230, 228, 226)
  const w = 5;
  const h = 5;
  const buf = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const isBorder = x === 0 || y === 0 || x === w - 1 || y === h - 1;
      const isCenter = x === 2 && y === 2;
      if (isBorder) {
        buf[idx] = 215;
        buf[idx + 1] = 214;
        buf[idx + 2] = 212;
        buf[idx + 3] = 255;
      } else if (isCenter) {
        buf[idx] = 230;
        buf[idx + 1] = 228;
        buf[idx + 2] = 226;
        buf[idx + 3] = 255;
      } else {
        buf[idx] = 140;
        buf[idx + 1] = 80;
        buf[idx + 2] = 40;
        buf[idx + 3] = 255;
      }
    }
  }
  applyBorderShadowKeyPixels(buf, w, h);
  // Corner border shadow cleared
  assert.equal(buf[3], 0);
  // Soap ring opaque
  assert.equal(buf[(1 * w + 1) * 4 + 3], 255);
  // Center highlight untouched
  assert.equal(buf[(2 * w + 2) * 4 + 3], 255);
});

