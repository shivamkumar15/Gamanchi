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

test('verifyPostalCode rejects a city that does not match the PIN', async () => {
  mockFetch(() =>
    new Response(
      JSON.stringify([
        {
          Status: 'Success',
          PostOffice: [
            postOffice({
              Name: 'Koregaon Park',
              District: 'Pune',
              Region: 'Pune',
              Block: 'Pune',
              Division: 'Pune City',
            }),
          ],
        },
      ]),
      { status: 200 },
    ),
  );
  try {
    assert.match(
      (await verifyPostalCode({ postcode: '411001', shippingCity: 'Mumbai', shippingState: 'Maharashtra' })) ?? '',
      /Pune/,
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
