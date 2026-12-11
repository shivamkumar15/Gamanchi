import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyPostalCode } from './pincode';

const originalFetch = globalThis.fetch;

const postOffice = (overrides: Record<string, string> = {}) => ({
  Name: 'Bandra West',
  District: 'Mumbai',
  Region: 'Mumbai',
  Block: 'Mumbai',
  Division: 'Mumbai North',
  State: 'Maharashtra',
  ...overrides,
});

const mockFetch = (handler: (url: string) => Response | never) => {
  globalThis.fetch = (async (url: string | URL | Request) => handler(String(url))) as typeof fetch;
};

test('verifyPostalCode accepts a real PIN, city and state', async () => {
  mockFetch(() =>
    new Response(JSON.stringify([{ Status: 'Success', PostOffice: [postOffice()] }]), { status: 200 }),
  );
  try {
    assert.equal(
      await verifyPostalCode({ postcode: '400050', shippingCity: 'Mumbai', shippingState: 'Maharashtra' }),
      null,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('verifyPostalCode rejects a PIN the directory does not know', async () => {
  mockFetch(() =>
    new Response(JSON.stringify([{ Status: 'Error', PostOffice: null }]), { status: 200 }),
  );
  try {
    assert.match(
      (await verifyPostalCode({ postcode: '123456', shippingCity: 'Mumbai', shippingState: 'Maharashtra' })) ?? '',
      /not found/,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('verifyPostalCode does not block on city mismatch (directory office names != city entered)', async () => {
  // Regression: PIN 751003 offices are listed under Andharua/Khordha while the
  // customer correctly entered city "bhubneshwar" — must not be rejected.
  mockFetch(() =>
    new Response(
      JSON.stringify([
        {
          Status: 'Success',
          PostOffice: [
            postOffice({
              Name: 'Andharua',
              District: 'Khorda',
              Region: 'Bhubaneswar HQ',
              Block: 'Khorda',
              Division: 'Khorda',
              State: 'Odisha',
            }),
          ],
        },
      ]),
      { status: 200 },
    ),
  );
  try {
    assert.equal(
      await verifyPostalCode({ postcode: '751003', shippingCity: 'bhubneshwar', shippingState: 'Odisha' }),
      null,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('verifyPostalCode rejects a state that does not match the PIN', async () => {
  mockFetch(() =>
    new Response(
      JSON.stringify([
        {
          Status: 'Success',
          PostOffice: [postOffice({ Name: 'Indiranagar', District: 'Bangalore', State: 'Karnataka' })],
        },
      ]),
      { status: 200 },
    ),
  );
  try {
    assert.match(
      (await verifyPostalCode({ postcode: '560038', shippingCity: 'Bangalore', shippingState: 'Kerala' })) ?? '',
      /Karnataka/,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('verifyPostalCode accepts alternate city spellings', async () => {
  mockFetch(() =>
    new Response(
      JSON.stringify([
        {
          Status: 'Success',
          PostOffice: [postOffice({ Name: 'Indiranagar', District: 'Bangalore', State: 'Karnataka' })],
        },
      ]),
      { status: 200 },
    ),
  );
  try {
    assert.equal(
      await verifyPostalCode({ postcode: '560039', shippingCity: 'Bengaluru', shippingState: 'Karnataka' }),
      null,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('verifyPostalCode accepts India Post state spellings that differ from the dropdown', async () => {
  const cases: Array<{ pin: string; datasetState: string; selectedState: string; city: string }> = [
    { pin: '492001', datasetState: 'Chhatisgarh', selectedState: 'Chhattisgarh', city: 'Raipur' },
    { pin: '605001', datasetState: 'Pondicherry', selectedState: 'Puducherry', city: 'Pondicherry' },
    { pin: '194101', datasetState: 'Jammu & Kashmir', selectedState: 'Ladakh', city: 'Leh' },
  ];
  mockFetch((url) => {
    const pin = url.split('/').pop() ?? '';
    const found = cases.find((c) => c.pin === pin);
    return new Response(
      JSON.stringify([
        {
          Status: 'Success',
          PostOffice: [postOffice({ District: found?.city ?? '', State: found?.datasetState ?? '' })],
        },
      ]),
      { status: 200 },
    );
  });
  try {
    for (const c of cases) {
      assert.equal(
        await verifyPostalCode({ postcode: c.pin, shippingCity: c.city, shippingState: c.selectedState }),
        null,
        `${c.pin} (${c.selectedState}) should be accepted`,
      );
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('verifyPostalCode fails open when India Post is unreachable', async () => {
  mockFetch(() => {
    throw new Error('network down');
  });
  try {
    assert.equal(
      await verifyPostalCode({ postcode: '400099', shippingCity: 'Mumbai', shippingState: 'Maharashtra' }),
      null,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
