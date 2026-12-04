import { createHmac } from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hashPassword,
  LoginLimiter,
  readCookie,
  sameOrigin,
  SESSION_COOKIE,
  signSession,
  verifyPassword,
  verifySession,
} from './auth';

test('password hash verifies the right password only, with a fresh salt each time', () => {
  const first = hashPassword('correct horse');
  const second = hashPassword('correct horse');
  assert.notEqual(first, second);
  assert.equal(verifyPassword('correct horse', first), true);
  assert.equal(verifyPassword('wrong horse', first), false);
  assert.equal(verifyPassword('correct horse', 'garbage'), false);
});

test('session token is signed, scoped to a user and expires', () => {
  const secret = 'test-secret';
  const token = signSession('admin', secret);
  assert.equal(verifySession(token, 'admin', secret), true);
  assert.equal(verifySession(token, 'someone-else', secret), false);
  assert.equal(verifySession(token, 'admin', 'other-secret'), false);
  assert.equal(verifySession(`${token}x`, 'admin', secret), false);

  const [payload] = token.split('.');
  const expired = Buffer.from(
    JSON.stringify({ u: 'admin', exp: Date.now() - 1000 }),
  ).toString('base64url');
  const signed = `${expired}.${createHmac('sha256', secret).update(expired).digest('base64url')}`;
  assert.equal(verifySession(signed, 'admin', secret), false);
  assert.equal(verifySession(payload, 'admin', secret), false);
});

test('cookie parsing reads the named value', () => {
  assert.equal(readCookie('a=1; gamanchi_admin=abc%2Bdef; b=2', 'gamanchi_admin'), 'abc+def');
  assert.equal(readCookie(undefined, 'gamanchi_admin'), null);
});

test('origin check accepts same host (ports ignored) and rejects another site', () => {
  assert.equal(sameOrigin('http://127.0.0.1:3000', '127.0.0.1:3000'), true);
  assert.equal(sameOrigin('https://gamanchis.com', 'gamanchis.com'), true);
  assert.equal(sameOrigin('http://gamanchis.com:8080', 'gamanchis.com:3001'), true);
  assert.equal(sameOrigin('https://evil.example', 'gamanchis.com'), false);
  assert.equal(sameOrigin('https://gamanchis.com.evil.example', 'gamanchis.com'), false);
  assert.equal(sameOrigin(undefined, 'gamanchis.com'), true);
  assert.equal(sameOrigin('http://gamanchis.com', undefined), false);
  assert.equal(sameOrigin('not a url', 'gamanchis.com'), false);
  assert.equal(sameOrigin('http://gamanchis.com', 'proxy:3001', 'gamanchis.com'), true);
});

test('login limiter locks out repeat failures and clears on success', () => {
  const limiter = new LoginLimiter(2, 60_000);
  assert.equal(limiter.blocked('1.2.3.4'), false);
  limiter.fail('1.2.3.4');
  limiter.fail('1.2.3.4');
  assert.equal(limiter.blocked('1.2.3.4'), true);
  limiter.clear('1.2.3.4');
  assert.equal(limiter.blocked('1.2.3.4'), false);
});
