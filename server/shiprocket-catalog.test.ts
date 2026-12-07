import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequest } from '../functions/api/[[path]]';
import { createDefaultAdminStore } from './admin-store';
import { getShiprocketCollections, getShiprocketProducts } from './shiprocket-catalog';

function makeWorkerEnv(initialStore = createDefaultAdminStore()) {
  const db = new Map<string, string>([['admin-store', JSON.stringify(initialStore)]]);
  return {
    DB: {
      prepare: () => ({
        bind: (...values: unknown[]) => ({
          first: async <T>() => {
            const value = db.get(values[0] as string);
            return (value ? { value } : null) as T | null;
          },
          run: async () => {
            db.set(values[0] as string, values[1] as string);
            return {};
          },
        }),
      }),
    },
    MEDIA: {
      get: async () => null,
      put: async () => undefined,
    },
  };
}

test('GET /api/shiprocket/products returns Postman-compliant catalog with unique long ids', async () => {
  const env = makeWorkerEnv();
  const res = await onRequest({
    request: new Request('https://gamanchis.com/api/shiprocket/products?page=1&limit=100'),
    env,
  });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), '*');

  const body = (await res.json()) as {
    data: {
      total: number;
      products: Array<{
        id: number;
        title: string;
        handle: string;
        status: string;
        image: { src: string };
        variants: Array<{
          id: number;
          price: string;
          compare_at_price: string | null;
          sku: string;
          quantity: number;
          image: { src: string };
        }>;
      }>;
    };
  };

  assert.equal(body.data.total, 3);
  assert.equal(body.data.products.length, 3);

  const productIds = new Set<number>();
  const variantIds = new Set<number>();
  for (const product of body.data.products) {
    assert.equal(Number.isInteger(product.id), true);
    assert.ok(product.id > 0);
    assert.equal(productIds.has(product.id), false);
    productIds.add(product.id);
    assert.equal(product.status, 'active');
    assert.match(product.image.src, /^https:\/\/gamanchis\.com\//);

    for (const variant of product.variants) {
      assert.equal(Number.isInteger(variant.id), true);
      assert.ok(variant.id > 0);
      assert.equal(variantIds.has(variant.id), false);
      variantIds.add(variant.id);
      assert.match(variant.price, /^\d+\.\d{2}$/);
      assert.match(variant.image.src, /^https:\/\/gamanchis\.com\//);
    }
  }

  assert.deepEqual(
    [...variantIds].sort((a, b) => a - b),
    [47792159326448, 47792332570864, 47803195523312, 47852481413360, 47855262236912],
  );
});

test('GET /api/shiprocket/products supports pagination while preserving total', async () => {
  const env = makeWorkerEnv();
  const res = await onRequest({
    request: new Request('https://gamanchis.com/api/shiprocket/products?page=2&limit=2'),
    env,
  });
  assert.equal(res.status, 200);
  const body = (await res.json()) as { data: { total: number; products: Array<{ handle: string }> } };
  assert.equal(body.data.total, 3);
  assert.equal(body.data.products.length, 1);
  assert.equal(body.data.products[0].handle, 'kesar-haldi-neem-calm-duo');
});

test('GET /api/shiprocket/collections and collection-products filter products accurately', async () => {
  const env = makeWorkerEnv();

  const colRes = await onRequest({
    request: new Request('https://gamanchis.com/api/shiprocket/collections?page=1&limit=100'),
    env,
  });
  assert.equal(colRes.status, 200);
  const colBody = (await colRes.json()) as {
    data: {
      total: number;
      collections: Array<{ id: number; handle: string; title: string; image: { src: string } }>;
    };
  };
  assert.equal(colBody.data.total, 3);
  const sigBars = colBody.data.collections.find((c) => c.handle === 'signature-bars');
  const giftSets = colBody.data.collections.find((c) => c.handle === 'gift-sets');
  assert.ok(sigBars);
  assert.ok(giftSets);
  assert.match(sigBars.image.src, /^https:\/\/gamanchis\.com\//);

  const missingParam = await onRequest({
    request: new Request('https://gamanchis.com/api/shiprocket/collection-products'),
    env,
  });
  assert.equal(missingParam.status, 400);

  const byColRes = await onRequest({
    request: new Request(`https://gamanchis.com/api/shiprocket/collection-products?collection_id=${giftSets.id}&page=1&limit=100`),
    env,
  });
  assert.equal(byColRes.status, 200);
  const byColBody = (await byColRes.json()) as { data: { total: number; products: Array<{ handle: string }> } };
  assert.equal(byColBody.data.total, 1);
  assert.equal(byColBody.data.products[0].handle, 'kesar-haldi-neem-calm-duo');

  const viaProductsQuery = await onRequest({
    request: new Request(`https://gamanchis.com/api/shiprocket/products?collection_id=${sigBars.id}&page=1&limit=100`),
    env,
  });
  assert.equal(viaProductsQuery.status, 200);
  const sigBody = (await viaProductsQuery.json()) as { data: { total: number; products: Array<{ handle: string }> } };
  assert.equal(sigBody.data.total, 2);
  assert.deepEqual(
    sigBody.data.products.map((p) => p.handle),
    ['kesar-haldi-glow', 'tulsi-neem-calm'],
  );

  const unknownCol = await onRequest({
    request: new Request('https://gamanchis.com/api/shiprocket/collection-products?collection_id=9999999'),
    env,
  });
  assert.equal(unknownCol.status, 200);
  assert.deepEqual(await unknownCol.json(), { data: { total: 0, products: [] } });
});

test('additional active admin products are exposed with unique integer IDs and matching collections', () => {
  const store = createDefaultAdminStore();
  store.products.push({
    id: 'prod-sandal-scrub',
    sku: 'GAM-SS-01',
    name: 'Red Sandalwood Scrub Bar',
    subtitle: 'Exfoliating · Woody',
    category: 'Botanical Scrubs',
    price: 249,
    compareAtPrice: 329,
    stock: 18,
    lowStockThreshold: 10,
    sold: 0,
    pack: 'Pack of 1 · 100g',
    scentNotes: 'Mysore sandalwood & raw cane sugar',
    status: 'Active',
    image: '/api/media/sandal.jpg',
    rating: 5,
    updatedAt: '2026-12-06T12:00:00.000Z',
  });

  const productsRes = getShiprocketProducts(store, 'https://gamanchis.com');
  assert.equal(productsRes.data.total, 4);
  const extra = productsRes.data.products.find((p) => p.handle === 'red-sandalwood-scrub-bar');
  assert.ok(extra);
  assert.equal(Number.isInteger(extra.id), true);
  assert.equal(extra.variants[0].price, '249.00');
  assert.equal(extra.variants[0].quantity, 18);
  assert.equal(extra.image.src, 'https://gamanchis.com/api/media/sandal.jpg');

  const collectionsRes = getShiprocketCollections(store, 'https://gamanchis.com');
  const scrubCol = collectionsRes.data.collections.find((c) => c.handle === 'botanical-scrubs');
  assert.ok(scrubCol);
  const scrubProducts = getShiprocketProducts(store, 'https://gamanchis.com', {
    collectionId: String(scrubCol.id),
  });
  assert.equal(scrubProducts.data.total, 1);
  assert.equal(scrubProducts.data.products[0].handle, 'red-sandalwood-scrub-bar');
});
