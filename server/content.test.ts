import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONTENT } from '../src/lib/editable-content';
import { parseContent, parseUpload } from './content';

const clone = () => JSON.parse(JSON.stringify(DEFAULT_CONTENT));

test('valid content round-trips through validation', () => {
  assert.deepEqual(parseContent(clone()), DEFAULT_CONTENT);
});

test('invalid values are rejected before they can be saved', () => {
  const missing = clone();
  delete missing.brand.story;
  assert.equal(parseContent(missing), null);

  const badUrl = clone();
  badUrl.brand.instagramUrl = 'javascript:alert(1)';
  assert.equal(parseContent(badUrl), null);

  const badEmail = clone();
  badEmail.brand.email = 'not-an-email';
  assert.equal(parseContent(badEmail), null);

  const negativePrice = clone();
  negativePrice.soaps.soap_l.price = -5;
  assert.equal(parseContent(negativePrice), null);

  const stringPrice = clone();
  stringPrice.soaps.soap_r.price = '199';
  assert.equal(parseContent(stringPrice), null);

  const emptyLabel = clone();
  emptyLabel.ingredientLabels.t_neem = '   ';
  assert.equal(parseContent(emptyLabel), null);

  const unsafeImage = clone();
  unsafeImage.images.logo = 'javascript:alert(1)';
  assert.equal(parseContent(unsafeImage), null);

  const missingImages = clone();
  delete missingImages.images;
  assert.equal(parseContent(missingImages), null);

  assert.equal(parseContent(null), null);
  assert.equal(parseContent({ brand: {} }), null);
});

test('image uploads only accept known keys and raster image data URLs', () => {
  const png =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==';
  const upload = parseUpload({ key: 'soap_l', dataUrl: png });
  assert.equal(upload?.ext, 'png');
  assert.equal(upload?.key, 'soap_l');
  assert.ok(upload!.bytes.length > 0);
  assert.equal(parseUpload({ key: 'unknown', dataUrl: png }), null);
  assert.equal(parseUpload({ key: 'logo', dataUrl: 'data:image/svg+xml;base64,AAA' }), null);
  assert.equal(parseUpload({ key: 'logo', dataUrl: 'https://example.com/a.png' }), null);
});
