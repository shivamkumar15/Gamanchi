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

async function readApiError(response: Response, prefix: string): Promise<string> {
  const payload = (await response.json().catch(() => null)) as {
    message?: unknown;
    errors?: unknown;
  } | null;
  const detail =
    typeof payload?.message === 'string' && payload.message
      ? payload.message
      : payload?.errors
        ? JSON.stringify(payload.errors)
        : '';
  return detail ? `${prefix} (${response.status}): ${detail}` : `${prefix} (${response.status}).`;
}

async function login(config: ShiprocketConfig): Promise<string> {
  const response = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: config.email, password: config.password }),
  });
  if (!response.ok) throw new Error(await readApiError(response, 'Shiprocket login failed'));
  const data = (await response.json()) as { token?: unknown };
  if (typeof data.token !== 'string' || !data.token) throw new Error('Shiprocket login returned no token.');
  return data.token;
}

function splitName(fullName: string): { first: string; last: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  return {
    first: parts[0] || 'Customer',
    last: parts.slice(1).join(' ') || '.',
  };
}

async function fetchPickupLocations(token: string): Promise<string[]> {
  const response = await fetch(`${API}/settings/company/pickup`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
  });
  if (!response.ok) return [];
  const json = (await response.json().catch(() => null)) as {
    data?: { shipping_address?: Array<{ pickup_location?: unknown }> };
  } | null;
  if (!Array.isArray(json?.data?.shipping_address)) return [];
  return json.data.shipping_address
    .map((addr) => (typeof addr?.pickup_location === 'string' ? addr.pickup_location.trim() : ''))
    .filter(Boolean);
}

interface AdhocResponse {
  shipment_id?: unknown;
  awb_code?: unknown;
  awb?: unknown;
  courier_name?: unknown;
  message?: unknown;
  errors?: unknown;
  shipments?: Array<{ id?: unknown; awb?: unknown; courier?: unknown }>;
  payload?: { shipment_id?: unknown; awb_code?: unknown; courier_name?: unknown };
  data?: { shipping_address?: Array<{ pickup_location?: unknown }> };
}

async function postAdhocOrder(
  token: string,
  payload: Record<string, unknown>,
): Promise<{ ok: boolean; status: number; data: AdhocResponse | null; errorText?: string }> {
  const response = await fetch(`${API}/orders/create/adhoc`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
  const data = (await response.json().catch(() => null)) as AdhocResponse | null;
  if (!response.ok) {
    const detail =
      typeof data?.message === 'string' && data.message
        ? data.message
        : data?.errors
          ? JSON.stringify(data.errors)
          : '';
    return {
      ok: false,
      status: response.status,
      data,
      errorText: detail ? `Shiprocket order creation failed (${response.status}): ${detail}` : `Shiprocket order creation failed (${response.status}).`,
    };
  }
  return { ok: true, status: response.status, data };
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
  const { first, last } = splitName(order.customerName);
  const orderDate = new Date(order.createdAt || Date.now()).toISOString().slice(0, 16).replace('T', ' ');
  const itemsSubTotal = order.items.reduce((sum, item) => sum + item.price * item.qty, 0);

  const payload: Record<string, unknown> = {
    order_id: order.id,
    order_date: orderDate,
    pickup_location: config.pickupLocation,
    billing_customer_name: first,
    billing_last_name: last,
    billing_address: order.shippingAddress,
    billing_city: order.shippingCity,
    billing_pincode: postcode,
    billing_state: state,
    billing_country: 'India',
    billing_email: order.customerEmail,
    billing_phone: phone,
    shipping_is_billing: true,
    order_items: order.items.map((item) => ({
      name: item.name,
      sku: item.productId,
      units: item.qty,
      selling_price: item.price,
      discount: 0,
      tax: 0,
      hsn: '',
    })),
    payment_method: order.paymentMethod === 'COD' ? 'COD' : 'Prepaid',
    sub_total: itemsSubTotal,
    total_discount: order.discountAmount,
    length: dimension(input.length, 10),
    breadth: dimension(input.breadth, 10),
    height: dimension(input.height, 5),
    weight: dimension(input.weight, 0.5),
  };

  if (config.channel && /^\d+$/.test(config.channel.trim())) {
    payload.channel_id = Number(config.channel.trim());
  }

  let res = await postAdhocOrder(token, payload);
  let data = res.data;
  let shipmentId = data?.shipment_id ?? data?.shipments?.[0]?.id ?? data?.payload?.shipment_id;

  const wrongPickupMsg = `${res.errorText ?? ''} ${typeof data?.message === 'string' ? data.message : ''}`;
  if ((!res.ok || shipmentId === undefined || shipmentId === null || shipmentId === '') && /pickup location/i.test(wrongPickupMsg)) {
    const locations = await fetchPickupLocations(token);
    if (locations.length === 0) {
      throw new Error(`No pickup address found in Shiprocket (Settings -> Pickup Addresses). (${wrongPickupMsg.trim()})`);
    }
    const exactIgnoreCase = locations.find(
      (loc) => loc.toLowerCase() === config.pickupLocation.trim().toLowerCase(),
    );
    const resolvedLocation = exactIgnoreCase ?? (locations.length === 1 ? locations[0] : null);
    if (!resolvedLocation) {
      throw new Error(`Wrong Pickup location entered. Valid Shiprocket nicknames: ${locations.join(', ')}`);
    }
    payload.pickup_location = resolvedLocation;
    res = await postAdhocOrder(token, payload);
    data = res.data;
    shipmentId = data?.shipment_id ?? data?.shipments?.[0]?.id ?? data?.payload?.shipment_id;
  }

  if (!res.ok) throw new Error(res.errorText ?? `Shiprocket order creation failed (${res.status}).`);
  if (shipmentId === undefined || shipmentId === null || shipmentId === '') {
    const locations = Array.isArray(data?.data?.shipping_address)
      ? data.data.shipping_address
          .map((addr) => (typeof addr?.pickup_location === 'string' ? addr.pickup_location : ''))
          .filter(Boolean)
      : [];
    const hint = locations.length > 0 ? ` Valid pickup locations: ${locations.join(', ')}` : '';
    const detail =
      typeof data?.message === 'string' && data.message
        ? `${data.message}${hint}`
        : data?.errors
          ? JSON.stringify(data.errors)
          : `Shiprocket did not return a shipment ID (${JSON.stringify(data).slice(0, 220)}).`;
    throw new Error(detail);
  }
  const rawAwb =
    typeof data?.awb_code === 'string'
      ? data.awb_code
      : typeof data?.awb === 'string'
        ? data.awb
        : typeof data?.payload?.awb_code === 'string'
          ? data.payload.awb_code
          : '';
  const courier =
    typeof data?.courier_name === 'string'
      ? data.courier_name
      : typeof data?.payload?.courier_name === 'string'
        ? data.payload.courier_name
        : '';
  return {
    shipmentId: String(shipmentId),
    awb: rawAwb,
    courier,
    trackingUrl: rawAwb ? `https://shiprocket.co/tracking/${encodeURIComponent(rawAwb)}` : '',
    createdAt: new Date().toISOString(),
  };
}

/** Non-blocking Shiprocket sync run after a Cashfree payment is confirmed. */
export async function syncOrderToShiprocket(
  config: Partial<ShiprocketConfig>,
  order: AdminOrder,
  fallback?: { postcode?: string; state?: string; phone?: string },
): Promise<void> {
  if (order.shipment) return;
  if (!config.email || !config.password || !config.pickupLocation) return;
  const postcode = order.shippingPostcode ?? fallback?.postcode;
  const state = order.shippingState ?? fallback?.state;
  const phone = order.customerPhone ?? fallback?.phone;
  if (!postcode || !state || !phone) return;
  try {
    order.shipment = await createShipment(
      {
        email: config.email,
        password: config.password,
        pickupLocation: config.pickupLocation,
        channel: config.channel,
      },
      order,
      { postcode, state, phone },
    );
    if (order.shipment.awb) order.status = 'Shipped';
  } catch (err) {
    console.error(`Auto-Shiprocket sync failed for #${order.id}:`, err);
  }
}
