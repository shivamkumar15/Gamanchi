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

/** Fetch with a hard timeout so a stalled Shiprocket cannot hang checkout/admin requests. */
async function fetchTimeout(url: string, init: RequestInit, ms = 8000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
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
  const response = await fetchTimeout(`${API}/auth/login`, {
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
  const response = await fetchTimeout(`${API}/settings/company/pickup`, {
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
  order_id?: unknown;
  awb_code?: unknown;
  awb?: unknown;
  courier_name?: unknown;
  message?: unknown;
  errors?: unknown;
  shipments?: Array<{ id?: unknown; order_id?: unknown; awb?: unknown; courier?: unknown }>;
  payload?: { shipment_id?: unknown; order_id?: unknown; awb_code?: unknown; courier_name?: unknown };
  data?: { shipping_address?: Array<{ pickup_location?: unknown }> };
}

async function postAdhocOrder(
  token: string,
  payload: Record<string, unknown>,
  path = 'orders/create/adhoc',
): Promise<{ ok: boolean; status: number; data: AdhocResponse | null; errorText?: string }> {
  const response = await fetchTimeout(`${API}/${path}`, {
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

/** Ad-hoc create/update payload. `order_id` is our SOA id, as passed at creation. */
function buildAdhocPayload(
  config: ShiprocketConfig,
  order: AdminOrder,
  input: ShipInput,
): Record<string, unknown> {
  const postcode = clean(input.postcode, 10);
  if (!postcode || !/^\d{6}$/.test(postcode)) throw new Error('A valid 6-digit delivery PIN code is required.');
  const state = clean(input.state, 80);
  if (!state) throw new Error('Delivery state is required.');
  const phone = clean(input.phone, 15);
  if (!phone || !/^\d{10}$/.test(phone)) throw new Error('A valid 10-digit mobile number is required.');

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
  return payload;
}

function parseIds(data: AdhocResponse | null): { shipmentId?: unknown; shiprocketOrderId?: unknown } {
  return {
    shipmentId: data?.shipment_id ?? data?.shipments?.[0]?.id ?? data?.payload?.shipment_id,
    shiprocketOrderId: data?.order_id ?? data?.shipments?.[0]?.order_id ?? data?.payload?.order_id,
  };
}

/** Creates an ad-hoc shipment and returns the identifiers to store on the order. */
export async function createShipment(
  config: ShiprocketConfig,
  order: AdminOrder,
  input: ShipInput,
): Promise<ShipmentInfo> {
  const payload = buildAdhocPayload(config, order, input); // validates address before any API call
  const token = await login(config);

  let res = await postAdhocOrder(token, payload);
  let data = res.data;
  let { shipmentId } = parseIds(data);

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
    shipmentId = parseIds(data).shipmentId;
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
  const shiprocketOrderId = parseIds(data).shiprocketOrderId;
  return {
    shipmentId: String(shipmentId),
    ...(shiprocketOrderId !== undefined && shiprocketOrderId !== null && shiprocketOrderId !== ''
      ? { shiprocketOrderId: String(shiprocketOrderId) }
      : {}),
    awb: rawAwb,
    courier,
    trackingUrl: rawAwb ? `https://shiprocket.co/tracking/${encodeURIComponent(rawAwb)}` : '',
    createdAt: new Date().toISOString(),
  };
}

async function srPost(token: string, path: string, body: Record<string, unknown>): Promise<void> {
  const response = await fetchTimeout(`${API}/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(await readApiError(response, `Shiprocket ${path} failed`));
}

/**
 * Cancels the shipment remotely. With an AWB, use the AWB endpoint; otherwise
 * cancel by Shiprocket order id (`ids`), falling back to the shipment id for
 * shipments created before order ids were stored.
 */
export async function cancelShipment(config: ShiprocketConfig, shipment: ShipmentInfo): Promise<void> {
  const token = await login(config);
  const errors: string[] = [];
  if (shipment.awb) {
    try {
      await srPost(token, 'orders/cancel/shipment/awbs', { awbs: [shipment.awb] });
      return;
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
  }
  const rawId = shipment.shiprocketOrderId ?? shipment.shipmentId;
  const id = /^\d+$/.test(rawId) ? Number(rawId) : rawId;
  try {
    await srPost(token, 'orders/cancel', { ids: [id] });
  } catch (err) {
    errors.push(err instanceof Error ? err.message : String(err));
    throw new Error(errors.join(' '));
  }
}

/** Pushes edited order/address fields to Shiprocket (`orders/update/adhoc`, before AWB assignment). */
export async function updateShipment(
  config: ShiprocketConfig,
  order: AdminOrder,
  input?: ShipInput,
): Promise<ShipmentInfo> {
  const existing = order.shipment;
  if (!existing) throw new Error('No Shiprocket shipment to update.');
  const payload = buildAdhocPayload(config, order, {
    postcode: order.shippingPostcode ?? input?.postcode,
    state: order.shippingState ?? input?.state,
    phone: order.customerPhone ?? input?.phone,
    length: input?.length,
    breadth: input?.breadth,
    height: input?.height,
    weight: input?.weight,
  });
  const token = await login(config);
  const res = await postAdhocOrder(token, payload, 'orders/update/adhoc');
  if (!res.ok) throw new Error(res.errorText ?? `Shiprocket order update failed (${res.status}).`);
  const ids = parseIds(res.data);
  const awb =
    typeof res.data?.awb_code === 'string'
      ? res.data.awb_code
      : typeof res.data?.awb === 'string'
        ? res.data.awb
        : existing.awb;
  const courier =
    typeof res.data?.courier_name === 'string' && res.data.courier_name
      ? res.data.courier_name
      : existing.courier;
  return {
    ...existing,
    ...(ids.shiprocketOrderId !== undefined && ids.shiprocketOrderId !== null && ids.shiprocketOrderId !== ''
      ? { shiprocketOrderId: String(ids.shiprocketOrderId) }
      : {}),
    awb,
    courier,
    trackingUrl: awb ? `https://shiprocket.co/tracking/${encodeURIComponent(awb)}` : existing.trackingUrl,
  };
}

/** First string value under any of `keys` (case-insensitive), searching nested objects/arrays. */
function findString(value: unknown, keys: string[], depth = 0): string | undefined {
  if (!value || typeof value !== 'object' || depth > 6) return undefined;
  const wanted = new Set(keys.map((k) => k.toLowerCase()));
  const entries = Array.isArray(value)
    ? value.map((item, i) => [String(i), item] as const)
    : Object.entries(value as Record<string, unknown>);
  for (const [key, val] of entries) {
    if (typeof val === 'string' && val && wanted.has(key.toLowerCase())) return val;
  }
  for (const [, val] of entries) {
    const found = findString(val, keys, depth + 1);
    if (found) return found;
  }
  return undefined;
}

/** Pulls carrier status/awb/courier from Shiprocket tracking (by shipment id, then AWB). */
export async function fetchTracking(
  config: ShiprocketConfig,
  shipment: ShipmentInfo,
): Promise<{ carrierStatus?: string; awb?: string; courier?: string }> {
  const token = await login(config);
  const paths = [
    `courier/track/shipment/${encodeURIComponent(shipment.shipmentId)}`,
    ...(shipment.awb ? [`courier/track/awb/${encodeURIComponent(shipment.awb)}`] : []),
  ];
  let lastError = '';
  for (const path of paths) {
    const response = await fetchTimeout(`${API}/${path}`, {
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    });
    if (!response.ok) {
      lastError = await readApiError(response, 'Shiprocket tracking failed');
      continue;
    }
    const data = (await response.json().catch(() => null)) as unknown;
    const carrierStatus = findString(data, ['track_status', 'shipment_status', 'current_status', 'status']);
    if (carrierStatus || findString(data, ['awb_code', 'awb'])) {
      return {
        carrierStatus,
        awb: findString(data, ['awb_code', 'awb']),
        courier: findString(data, ['courier_name', 'courier']),
      };
    }
    lastError = 'Shiprocket tracking returned no status.';
  }
  throw new Error(lastError || 'Shiprocket tracking failed.');
}

/** Forward-only mapping of carrier status onto our order statuses. */
export function mapCarrierStatus(carrierStatus: string): 'Shipped' | 'Delivered' | 'Cancelled' | undefined {
  const s = carrierStatus.toLowerCase();
  if (s.includes('delivered')) return 'Delivered';
  if (s.includes('cancel')) return 'Cancelled';
  if (/(out for delivery|in transit|picked|shipped|dispatched)/.test(s)) return 'Shipped';
  return undefined;
}

export type ShiprocketSyncAction = 'created' | 'cancelled' | 'updated' | 'tracked' | 'none';
export interface ShiprocketSyncResult {
  action: ShiprocketSyncAction;
  error?: string;
}

/** Order fields whose edits are pushed to Shiprocket via `orders/update/adhoc`. */
export const SHIPROCKET_SYNC_FIELDS = [
  'customerName',
  'customerEmail',
  'customerPhone',
  'shippingAddress',
  'shippingCity',
  'shippingState',
  'shippingPostcode',
  'paymentMethod',
] as const;

/**
 * Mirrors an admin order change onto Shiprocket, mutating `order` in place:
 * Cancelled -> cancel remotely, Shipped without a shipment -> create,
 * shipping-field edits -> update, optionally refresh tracking back into admin.
 * Failures are stamped on `order.shipment.syncError` and returned, never thrown,
 * so the admin save always succeeds and can be retried via the sync endpoint.
 */
export async function syncOrderChangeToShiprocket(
  config: Partial<ShiprocketConfig>,
  order: AdminOrder,
  opts: { prev?: AdminOrder; forceUpdate?: boolean; refreshTracking?: boolean } = {},
): Promise<ShiprocketSyncResult> {
  const shipment = order.shipment;
  const cancelled = order.status === 'Cancelled';
  // forceUpdate (manual Sync retry) also creates for a Processing order that never got a shipment.
  const needsCreate =
    !cancelled &&
    (!shipment || shipment.cancelledAt) &&
    (order.status === 'Shipped' || (opts.forceUpdate && order.status === 'Processing'));
  const needsCancel = cancelled && shipment && !shipment.cancelledAt;
  const fieldsChanged =
    opts.prev !== undefined &&
    SHIPROCKET_SYNC_FIELDS.some((f) => opts.prev?.[f] !== order[f]);
  const needsUpdate =
    !cancelled && !!shipment && !shipment.cancelledAt && (opts.forceUpdate || fieldsChanged);
  const needsTrack = !!opts.refreshTracking && !!shipment && !shipment.cancelledAt && !needsCancel;

  if (!needsCreate && !needsCancel && !needsUpdate && !needsTrack) return { action: 'none' };
  if (!config.email || !config.password || !config.pickupLocation) {
    const error = 'Shiprocket is not configured.';
    order.syncError = error;
    if (order.shipment) order.shipment.syncError = error;
    return { action: 'none', error };
  }
  const full: ShiprocketConfig = {
    email: config.email,
    password: config.password,
    pickupLocation: config.pickupLocation,
    channel: config.channel,
  };

  let action: ShiprocketSyncAction = 'none';
  try {
    if (needsCancel) {
      await cancelShipment(full, order.shipment!);
      order.shipment!.cancelledAt = new Date().toISOString();
      action = 'cancelled';
    } else if (needsCreate) {
      order.shipment = await createShipment(full, order, {
        postcode: order.shippingPostcode,
        state: order.shippingState,
        phone: order.customerPhone,
      });
      action = 'created';
    } else if (needsUpdate) {
      order.shipment = await updateShipment(full, order);
      action = 'updated';
    }

    if (needsTrack && order.shipment && !order.shipment.cancelledAt && order.status !== 'Cancelled') {
      const tracked = await fetchTracking(full, order.shipment);
      if (tracked.carrierStatus) order.shipment.status = tracked.carrierStatus;
      if (tracked.awb && !order.shipment.awb) {
        order.shipment.awb = tracked.awb;
        order.shipment.trackingUrl = `https://shiprocket.co/tracking/${encodeURIComponent(tracked.awb)}`;
      }
      if (tracked.courier && !order.shipment.courier) order.shipment.courier = tracked.courier;
      const mapped = tracked.carrierStatus ? mapCarrierStatus(tracked.carrierStatus) : undefined;
      // Forward-only: never move Delivered/Cancelled backwards from a tracking poll.
      if (mapped === 'Delivered') order.status = 'Delivered';
      else if (mapped === 'Cancelled' && order.status !== 'Delivered') order.status = 'Cancelled';
      else if (mapped === 'Shipped' && order.status === 'Processing') order.status = 'Shipped';
      if (action === 'none') action = 'tracked';
    }
    if (order.shipment) {
      order.shipment.lastSyncedAt = new Date().toISOString();
      delete order.shipment.syncError;
    }
    delete order.syncError;
    return { action };
  } catch (err) {
    const error = err instanceof Error ? err.message : 'Shiprocket sync failed.';
    order.syncError = error;
    if (order.shipment) order.shipment.syncError = error;
    return { action, error };
  }
}

/** Non-blocking Shiprocket sync run after a Cashfree payment is confirmed. */
export async function syncOrderToShiprocket(
  config: Partial<ShiprocketConfig>,
  order: AdminOrder,
  fallback?: { postcode?: string; state?: string; phone?: string },
): Promise<void> {
  if (order.shipment) return;
  if (!config.email || !config.password || !config.pickupLocation) {
    order.syncError = 'Shiprocket is not configured.';
    return;
  }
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
    delete order.syncError;
    if (order.shipment.awb) order.status = 'Shipped';
  } catch (err) {
    // Stamp the failure on the order so admin sees/retry it instead of silently orphaning the order.
    order.syncError = err instanceof Error ? err.message : 'Shiprocket sync failed.';
    console.error(`Auto-Shiprocket sync failed for #${order.id}:`, err);
  }
}
