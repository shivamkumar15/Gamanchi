// Shared Indian delivery-address validation for checkout (browser + API).
export const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
] as const;

export type IndianState = (typeof INDIAN_STATES)[number];

// First digit of a PIN code identifies its postal region; every state must
// fall inside its region so an address cannot pair a Delhi PIN with Kerala.
const PIN_REGION: Record<string, readonly IndianState[]> = {
  '1': ['Delhi', 'Chandigarh', 'Punjab', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Ladakh'],
  '2': ['Uttar Pradesh', 'Uttarakhand'],
  '3': ['Rajasthan', 'Gujarat'],
  '4': ['Maharashtra', 'Madhya Pradesh', 'Chhattisgarh', 'Goa'],
  '5': ['Andhra Pradesh', 'Telangana', 'Karnataka'],
  '6': ['Tamil Nadu', 'Kerala', 'Puducherry'],
  '7': [
    'West Bengal',
    'Odisha',
    'Assam',
    'Arunachal Pradesh',
    'Manipur',
    'Meghalaya',
    'Mizoram',
    'Nagaland',
    'Sikkim',
    'Tripura',
  ],
  '8': ['Bihar', 'Jharkhand'],
};

export interface ShippingAddressInput {
  customerName: string;
  shippingAddress: string;
  shippingCity: string;
  shippingState: string;
  postcode: string;
}

const TEXT_CHARS = /^[A-Za-z\u0900-\u097F][A-Za-z\u0900-\u097F .'-]*$/;
const ADDRESS_CHARS = /^[A-Za-z0-9\u0900-\u097F][A-Za-z0-9\u0900-\u097F .,/#'()&:-]*$/;
const JUNK = /^(?:test|testing|asdf|asdfgh|qwerty|abcd?|xyz|dummy|fake|random|none|n\/?a|null|sample|xxx+)$/i;

const isJunk = (value: string): boolean => {
  const compact = value.replace(/\s+/g, ' ').trim();
  return JUNK.test(compact) || compact.split(' ').some((word) => JUNK.test(word));
};

const repeats = (value: string): boolean => /(.)\1{3,}/.test(value);

const isSequentialPin = (pin: string): boolean => {
  const digits = pin.split('').map(Number);
  const ascending = digits.every((d, i) => i === 0 || d === digits[i - 1] + 1);
  const descending = digits.every((d, i) => i === 0 || d === digits[i - 1] - 1);
  return ascending || descending;
};

/** Returns the first human-readable problem, or null when the address is usable. */
export function validateShippingAddress(input: ShippingAddressInput): string | null {
  const name = input.customerName.trim();
  if (name.length < 3 || name.length > 120 || !TEXT_CHARS.test(name) || repeats(name) || isJunk(name)) {
    return 'Please enter your real full name (letters only).';
  }
  if (name.split(/\s+/).length < 2) {
    return 'Please enter your first and last name.';
  }

  const address = input.shippingAddress.trim();
  if (address.length < 10 || address.length > 300 || !ADDRESS_CHARS.test(address)) {
    return 'Please enter a complete street address with house / flat number or locality and street / area.';
  }
  // No digit requirement: many real addresses are locality-only (e.g. a village or
  // area name with no house number), and rejecting them blocks genuine orders.
  if (!/[A-Za-z\u0900-\u097F]/.test(address)) {
    return 'The street address must include a street, locality or landmark name.';
  }
  if (address.split(/\s+/).length < 2 || repeats(address) || isJunk(address)) {
    return 'Please enter a real street address, not a placeholder.';
  }

  const city = input.shippingCity.trim();
  if (city.length < 2 || city.length > 80 || !TEXT_CHARS.test(city) || repeats(city) || isJunk(city)) {
    return 'Please enter a valid city name.';
  }

  const state = input.shippingState.trim();
  if (!(INDIAN_STATES as readonly string[]).includes(state)) {
    return 'Please select a valid Indian state.';
  }

  const postcode = input.postcode.trim();
  if (!/^[1-9]\d{5}$/.test(postcode)) {
    return 'A valid 6-digit PIN code is required.';
  }
  if (repeats(postcode) || isSequentialPin(postcode)) {
    return 'Please enter your real 6-digit PIN code.';
  }
  const region = PIN_REGION[postcode[0]];
  if (!region || !region.includes(state as IndianState)) {
    return `That PIN code does not belong to ${state}. Please check both.`;
  }

  return null;
}

const phoneRepeats = (phone: string): boolean =>
  /^(\d)\1{9}$/.test(phone) || phone === '1234567890' || phone === '0123456789';

export function validateIndianPhone(raw: string): string | null {
  const phone = raw.replace(/[\s-]/g, '');
  if (!/^[6-9]\d{9}$/.test(phone)) return 'A valid 10-digit Indian mobile number is required.';
  if (phoneRepeats(phone)) return 'Please enter your real 10-digit mobile number.';
  return null;
}
