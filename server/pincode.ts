// Checks a delivery PIN code against the India Post directory so invented PINs
// and state/PIN mismatches are caught even when the address looks well formed.
// City is deliberately NOT checked: customers enter metro/suburb/locality names
// (and spelling variants) that rarely match post-office fields for their PIN,
// which wrongly blocked genuine orders (e.g. Bhubaneswar PINs listed under
// Khordha-district villages). Delivery is driven by PIN + address text.
interface PostOffice {
  Name?: string | null;
  District?: string | null;
  Region?: string | null;
  Block?: string | null;
  Division?: string | null;
  State?: string | null;
}

export interface PostalCheckInput {
  postcode: string;
  shippingCity: string;
  shippingState: string;
}

const ENDPOINT = 'https://api.postalpincode.in/pincode';
const TIMEOUT_MS = 4000;
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

const cache = new Map<string, { at: number; offices: PostOffice[] }>();

const normalize = (value: string): string =>
  value.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');

// India Post dataset spellings versus the dropdown spellings customers pick.
const STATE_ALIASES: Record<string, string> = {
  chhatisgarh: 'chhattisgarh',
  pondicherry: 'puducherry',
  ladakh: 'jammuandkashmir',
};

const stateKey = (value: string): string => {
  const key = normalize(value);
  return STATE_ALIASES[key] ?? key;
};

async function lookupPostalCode(pin: string): Promise<PostOffice[] | null> {
  const cached = cache.get(pin);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.offices;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${ENDPOINT}/${pin}`, { signal: controller.signal });
    if (!res.ok) return null;
    const data = (await res.json()) as Array<{ Status?: string; PostOffice?: PostOffice[] | null }> | null;
    const entry = Array.isArray(data) ? data[0] : null;
    if (!entry) return null;
    if (entry.Status !== 'Success') return [];
    const offices = entry.PostOffice ?? [];
    if (offices.length > 0) cache.set(pin, { at: Date.now(), offices });
    return offices;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Returns a customer-facing error, or null when the PIN exists and matches the state. */
export async function verifyPostalCode(input: PostalCheckInput): Promise<string | null> {
  const offices = await lookupPostalCode(input.postcode.trim());
  // India Post unreachable: the offline PIN/state checks already ran, so let the order through.
  if (offices === null) {
    console.warn('[pincode] India Post lookup failed; skipping online PIN check.');
    return null;
  }
  if (offices.length === 0) {
    return 'That PIN code was not found in the India Post directory. Please check it.';
  }

  const state = stateKey(input.shippingState);
  const stateMatches = offices.some((office) => stateKey(office.State ?? '') === state);
  if (!stateMatches) {
    const actual = offices[0]?.State?.trim();
    return actual
      ? `That PIN code belongs to ${actual}, not ${input.shippingState}. Please check both.`
      : 'That PIN code does not match the selected state. Please check both.';
  }

  return null;
}
