import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultAdminStore,
  createOrder,
  parseAdminMediaUpload,
  updateOrderStatus,
  updateSettings,
  upsertCampaign,
  upsertCustomer,
  upsertDiscount,
  upsertProduct,
  upsertTicket,
} from './admin-store';
import { buildSalesSeriesFromOrders } from '../src/admin/admin-api';

test('product upsert creates and edits products with validation', () => {
  const state = createDefaultAdminStore();
  const initialLen = state.products.length;

  const created = upsertProduct(state, {
    name: 'Jasmine Milk Bar',
    price: 349,
    compareAtPrice: 449,
    stock: 25,
    category: 'Signature Bars',
  });
  assert.ok(created);
  assert.equal(state.products.length, initialLen + 1);
  assert.equal(created.name, 'Jasmine Milk Bar');
  assert.equal(created.stock, 25);

  const edited = upsertProduct(
    state,
    {
      name: 'Jasmine Milk Bar Reserve',
      price: 399,
      stock: 40,
    },
    created.id,
  );
  assert.ok(edited);
  assert.equal(edited.name, 'Jasmine Milk Bar Reserve');
  assert.equal(edited.stock, 40);
  assert.equal(state.products.length, initialLen + 1);

  assert.equal(upsertProduct(state, { name: '', price: -10, stock: 5 }), null);
});

test('createOrder deducts stock, applies valid discount, updates customer and status', () => {
  const state = createDefaultAdminStore();
  const targetProduct = state.products[0];
  targetProduct.stock = 10;
  const initialStock = targetProduct.stock;
  const initialSold = targetProduct.sold;
  const customer = upsertCustomer(state, {
    name: 'Test Buyer',
    email: 'buyer@example.com',
    city: 'Mumbai',
  });
  assert.ok(customer);
  const discount = upsertDiscount(state, {
    code: 'RITUAL15',
    type: 'percentage',
    value: 15,
    minOrder: 0,
  });
  assert.ok(discount);
  const initialOrders = customer.ordersCount;

  const order = createOrder(state, {
    customerId: customer.id,
    items: [{ productId: targetProduct.id, qty: 2 }],
    discountCode: 'RITUAL15',
    paymentMethod: 'UPI',
  });

  assert.ok(order);
  assert.equal(order.subtotal, targetProduct.price * 2);
  assert.equal(order.discountCode, 'RITUAL15');
  assert.equal(order.discountAmount, Math.round((order.subtotal * 15) / 100));
  assert.equal(order.total, order.subtotal - order.discountAmount);
  assert.equal(order.status, 'Processing');

  const updatedProduct = state.products.find((p) => p.id === targetProduct.id)!;
  assert.equal(updatedProduct.stock, initialStock - 2);
  assert.equal(updatedProduct.sold, initialSold + 2);
  assert.equal(customer.ordersCount, initialOrders + 1);

  const shipped = updateOrderStatus(state, order.id, { status: 'Delivered', notes: 'Signed' });
  assert.equal(shipped?.status, 'Delivered');
  assert.equal(shipped?.notes, 'Signed');
});

test('updateOrderStatus applies valid shipping edits and ignores invalid ones', () => {
  const state = createDefaultAdminStore();
  state.products[0].stock = 10;
  const order = createOrder(state, {
    customerName: 'Meera Joshi',
    customerEmail: 'meera@example.com',
    shippingCity: 'Pune',
    items: [{ productId: state.products[0].id, qty: 1 }],
    paymentMethod: 'COD',
  });
  assert.ok(order);

  const edited = updateOrderStatus(state, order.id, {
    customerPhone: '+91 98765-43210',
    shippingAddress: '9 FC Road, Shivajinagar',
    shippingState: 'Maharashtra',
    shippingPostcode: '411005',
    customerEmail: 'not-an-email',
  });
  assert.equal(edited?.customerPhone, '9876543210');
  assert.equal(edited?.shippingAddress, '9 FC Road, Shivajinagar');
  assert.equal(edited?.shippingState, 'Maharashtra');
  assert.equal(edited?.shippingPostcode, '411005');
  assert.equal(edited?.customerEmail, 'meera@example.com');

  const ignored = updateOrderStatus(state, order.id, { shippingPostcode: '123', customerPhone: '12345' });
  assert.equal(ignored?.shippingPostcode, '411005');
  assert.equal(ignored?.customerPhone, '9876543210');
});

test('createOrder persists phone/state/PIN needed for Shiprocket dispatch', () => {
  const state = createDefaultAdminStore();
  state.products[0].stock = 10;
  const order = createOrder(state, {
    customerName: 'Kabir Rao',
    customerEmail: 'kabir@example.com',
    shippingCity: 'Patna',
    customerPhone: '+91 86519-15509',
    shippingState: 'Bihar',
    shippingPostcode: '804452',
    items: [{ productId: state.products[0].id, qty: 1 }],
    paymentMethod: 'COD',
  });
  assert.ok(order);
  assert.equal(order.customerPhone, '8651915509');
  assert.equal(order.shippingState, 'Bihar');
  assert.equal(order.shippingPostcode, '804452');
});

test('customers, discounts, campaigns, tickets, settings and media upload validate cleanly', () => {
  const state = createDefaultAdminStore();

  const cust = upsertCustomer(state, {
    name: 'Aarav Mehta',
    email: 'aarav@example.com',
    city: 'Jaipur',
  });
  assert.ok(cust);
  assert.equal(upsertCustomer(state, { name: 'Bad', email: 'not-email' }), null);

  const disc = upsertDiscount(state, {
    code: 'monsoon20',
    type: 'percentage',
    value: 20,
    minOrder: 500,
  });
  assert.ok(disc);
  assert.equal(disc.code, 'MONSOON20');

  const camp = upsertCampaign(state, {
    title: 'Monsoon Glow',
    channel: 'Email',
    status: 'Active',
  });
  assert.ok(camp);
  assert.equal(camp.title, 'Monsoon Glow');
  assert.equal(camp.reach, 0);
  assert.equal(camp.clicks, 0);
  assert.equal(camp.revenueAttributed, 0);

  const ticket = upsertTicket(state, {
    customerName: 'Aarav',
    customerEmail: 'aarav@example.com',
    subject: 'Shipping question',
    message: 'When will it arrive?',
  });
  assert.ok(ticket);
  const resolved = upsertTicket(state, { status: 'Resolved', reply: 'Sent tracking link.' }, ticket.id);
  assert.equal(resolved?.status, 'Resolved');

  const settings = updateSettings(state, { lowStockDefault: 10, gstPercent: 18 });
  assert.equal(settings?.lowStockDefault, 10);
  assert.equal(settings?.gstPercent, 18);

  const png =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==';
  const uploaded = parseAdminMediaUpload({ name: 'Rose Bar', dataUrl: png });
  assert.ok(uploaded);
  assert.match(uploaded.filename, /^prod_rose_bar_[a-z0-9]+\.png$/);
  assert.equal(parseAdminMediaUpload({ name: 'x', dataUrl: 'data:image/svg+xml;base64,AAA' }), null);
});

test('new records default without dummy values and sales series derives from real orders', () => {
  const state = createDefaultAdminStore();
  assert.equal(state.orders.length, 0);
  assert.equal(state.customers.length, 0);
  assert.equal(state.discounts.length, 0);
  assert.equal(state.campaigns.length, 0);
  assert.equal(state.notifications.length, 0);
  assert.equal(state.tickets.length, 0);
  assert.deepEqual(buildSalesSeriesFromOrders(state.orders, '30D'), []);

  const product = upsertProduct(state, {
    name: 'Pure Neem Bar',
    price: 299,
    stock: 10,
  });
  assert.ok(product);
  assert.equal(product.rating, 0);

  const customer = upsertCustomer(state, {
    name: 'Neha Singh',
    email: 'neha@example.com',
  });
  assert.ok(customer);
  assert.equal(customer.phone, '');
  assert.equal(customer.city, '');
  assert.equal(customer.favoriteScent, '');

  const order = createOrder(state, {
    customerId: customer.id,
    items: [{ productId: product.id, qty: 2 }],
    paymentMethod: 'UPI',
  });
  assert.ok(order);
  assert.equal(order.id, 'SOA10001');

  const series7d = buildSalesSeriesFromOrders(state.orders, '7D');
  assert.equal(series7d.length, 7);
  assert.equal(series7d.reduce((s, p) => s + p.revenue, 0), 598);
  assert.equal(series7d.reduce((s, p) => s + p.orders, 0), 1);
});
