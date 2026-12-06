// Shiprocket's v1 external API. Runs unchanged in Node and Workers (fetch only).
import type { AdminOrder, ShipmentInfo } from '../src/lib/admin-types';

const API = 'https://apiv2.shiprocket.in/v1/external';

export interface ShiprocketConfig {
  email: string;
  password: string;
  pickupLocation: string;
  channel?: string;
}

export interface ShipInput {
  postcode: unknown;
  state: unknown;
  phone: unknown;
  length?: unknown;
  breadth?: unknown;
  height?: unknown;
  weight?: unknown;
}

const clean = (value: unknown, max: number): string | null =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= max ? value.trim() : null;

const dimension = (value: unknown, fallback: number): number => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 && number <= 1000 ? number : fallback;
};

async function login(config: ShiprocketConfig): Promise<string> {
  const response = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: config.email, password: config.password }),
  });
  if (!response.ok) throw new Error(`Shiprocket login failed (${response.status}).`);
  const data = (await response.json()) as { token?: unknown };
  if (typeof data.token !== 'string' || !data.token) throw new Error('Shiprocket login returned no token.');
  return data.token;
}

/** Creates an ad-hoc shipment and returns the identifiers to store on the order. */
export async function createShipment(
  config: ShiprocketConfig,
  order: AdminOrder,
  input: ShipInput,
): Promise<ShipmentInfo> {
  const postcode = clean(input.postcode, 10);
  if (!postcode || !/^\d{6}$/.test(postcode)) throw new Error('A valid 6-digit delivery PIN code is required.');
  const state = clean(input.state, 80);
  if (!state) throw new Error('Delivery state is required.');
  const phone = clean(input.phone, 15);
  if (!phone || !/^\d{10}$/.test(phone)) throw new Error('A valid 10-digit mobile number is required.');

  const token = await login(config);
  const [year, month, day] = new Date().toISOString().slice(0, 10).split('-');
  const payload = {
    order_id: order.id,
    order_date: `${day}-${month}-${year}`,
    pickup_location: config.pickupLocation,
    channel: config.channel || 'Manual',
    customer_name: order.customerName,
    billing_address: order.shippingAddress,
    billing_city: order.shippingCity,
    billing_state: state,
    billing_postcode: postcode,
    billing_country: 'India',
    billing_phone: phone,
    billing_email: order.customerEmail,
    shipping_name: order.customerName,
    shipping_address: order.shippingAddress,
    shipping_city: order.shippingCity,
    shipping_state: state,
    shipping_postcode: postcode,
    shipping_country: 'India',
    shipping_phone: phone,
    shipping_email: order.customerEmail,
    sku: order.items[0]?.productId ?? 'GAMANCHI',
    order_items: order.items.map((item) => ({
      sku: item.productId,
      name: item.name,
      qty: item.qty,
      unit_price: item.price,
    })),
    payment_method: order.paymentMethod === 'COD' ? 'COD' : 'Prepaid',
    sub_total: order.subtotal,
    total_discount: order.discountAmount,
    total: order.total,
    length: dimension(input.length, 10),
    breadth: dimension(input.breadth, 10),
    height: dimension(input.height, 5),
    weight: dimension(input.weight, 0.5),
  };

  const response = await fetch(`${API}/orders/create/adhoc`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error(`Shiprocket order creation failed (${response.status}).`);
  const data = (await response.json()) as {
    shipment_id?: unknown;
    awb?: unknown;
    courier_name?: unknown;
  };
  if (data.shipment_id === undefined || data.shipment_id === null) {
    throw new Error('Shiprocket did not return a shipment ID.');
  }
  const awb = typeof data.awb === 'string' ? data.awb : '';
  return {
    shipmentId: String(data.shipment_id),
    awb,
    courier: typeof data.courier_name === 'string' ? data.courier_name : '',
    trackingUrl: awb ? `https://shiprocket.co/tracking/${encodeURIComponent(awb)}` : '',
    createdAt: new Date().toISOString(),
  };
}
