import assert from 'node:assert/strict';
import { test } from 'node:test';
import jwt from 'jsonwebtoken';
import { wajibLogin } from '../middleware/auth.js';

const TEST_SECRET = 'test-only-secret-for-auth-middleware';
process.env.JWT_SECRET = TEST_SECRET;

function invokeMiddleware(token) {
  const req = { headers: token ? { authorization: `Bearer ${token}` } : {} };
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
  let nextCalled = false;
  wajibLogin(req, res, () => {
    nextCalled = true;
  });
  return { req, res, nextCalled };
}

function signClaims(claims) {
  return jwt.sign(claims, TEST_SECRET, {
    expiresIn: '1h',
    issuer: 'kelazz-api',
    audience: 'kelazz-app',
    algorithm: 'HS256',
  });
}

test('memblokir sesi demo lama pada seluruh rute terautentikasi', () => {
  const token = signClaims({ mode: 'demo', sub: 'demo-user-123' });
  const result = invokeMiddleware(token);

  assert.equal(result.res.statusCode, 401);
  assert.equal(result.nextCalled, false);
});

test('menerima token pengguna valid dan menolak token yang tidak valid', () => {
  const valid = invokeMiddleware(signClaims({ sub: 'user-123' }));
  assert.equal(valid.nextCalled, true);
  assert.equal(valid.req.user.sub, 'user-123');

  const invalid = invokeMiddleware('not-a-valid-token');
  assert.equal(invalid.res.statusCode, 401);
  assert.equal(invalid.nextCalled, false);
});
