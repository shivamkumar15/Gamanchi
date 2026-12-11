import test from 'node:test';
import assert from 'node:assert/strict';
import { RateLimiter } from './rate-limit';

test('allows up to the limit, then blocks until the window resets', () => {
  const limiter = new RateLimiter(3, 60_000);
  assert.equal(limiter.hit('1.2.3.4', 0), null);
  assert.equal(limiter.hit('1.2.3.4', 1_000), null);
  assert.equal(limiter.hit('1.2.3.4', 2_000), null);
  const blockedFor = limiter.hit('1.2.3.4', 3_000);
  assert.ok(blockedFor !== null && blockedFor > 0 && blockedFor <= 60_000);
  // Window resets
  assert.equal(limiter.hit('1.2.3.4', 61_000), null);
});

test('keys are independent per IP', () => {
  const limiter = new RateLimiter(1, 60_000);
  assert.equal(limiter.hit('10.0.0.1', 0), null);
  assert.ok(limiter.hit('10.0.0.1', 1) !== null);
  assert.equal(limiter.hit('10.0.0.2', 1), null);
});
