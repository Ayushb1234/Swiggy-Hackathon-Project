import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isAllowedOrigin,
  isStrongJwtSecret,
  isValidBase64Key,
  parseAllowedOrigins,
  parseTrustProxy,
} from '../src/config/security.js';

test('parses a comma-separated origin allowlist and removes duplicates', () => {
  assert.deepEqual(
    parseAllowedOrigins('https://campus.example, http://localhost:5173, https://campus.example/'),
    ['https://campus.example', 'http://localhost:5173'],
  );
});

test('rejects origin entries that contain paths', () => {
  assert.throws(() => parseAllowedOrigins('https://campus.example/app'));
});

test('allows only exact configured origins', () => {
  const allowed = ['https://campus.example'];
  assert.equal(isAllowedOrigin('https://campus.example', allowed), true);
  assert.equal(isAllowedOrigin('https://evil.example', allowed), false);
  assert.equal(isAllowedOrigin('https://campus.example.attacker.test', allowed), false);
  assert.equal(isAllowedOrigin('not-a-url', allowed), false);
});

test('accepts only canonical base64 values that decode to 32 bytes', () => {
  const valid = Buffer.alloc(32, 7).toString('base64');
  assert.equal(isValidBase64Key(valid), true);
  assert.equal(isValidBase64Key('not-a-key'), false);
  assert.equal(isValidBase64Key(undefined), false);
});

test('rejects weak or placeholder JWT secrets', () => {
  assert.equal(isStrongJwtSecret('short-secret'), false);
  assert.equal(isStrongJwtSecret('replace-this-with-a-long-random-secret-value'), false);
  assert.equal(isStrongJwtSecret('GENERATE_A_RANDOM_SECRET_AT_LEAST_32_CHARACTERS'), false);
  assert.equal(isStrongJwtSecret('a'.repeat(40)), true);
});

test('parses trusted proxy hop count safely', () => {
  assert.equal(parseTrustProxy(undefined), false);
  assert.equal(parseTrustProxy('0'), false);
  assert.equal(parseTrustProxy('1'), 1);
  assert.throws(() => parseTrustProxy('all'));
  assert.throws(() => parseTrustProxy('99'));
});
