import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';

// These requests are answered before any database call, so MongoDB is not needed.
process.env.CLIENT_ORIGIN = 'https://campus.example, http://localhost:5173';
process.env.JWT_SECRET = 'k'.repeat(48);

let server: Server;
let base = '';

before(async () => {
  const { app } = await import('../src/app.js');
  await new Promise<void>((resolve) => { server = app.listen(0, '127.0.0.1', () => resolve()); });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
});
after(() => { server.close(); });

test('liveness responds and carries a request ID', async () => {
  const response = await fetch(`${base}/health/live`);
  assert.equal(response.status, 200);
  assert.ok(response.headers.get('x-request-id'));
});

test('readiness reports 503 without a database', async () => {
  assert.equal((await fetch(`${base}/health/ready`)).status, 503);
});

test('invalid JSON returns a safe 400 with a request ID', async () => {
  const response = await fetch(`${base}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{oops' });
  const body = await response.json() as { requestId: string };
  assert.equal(response.status, 400);
  assert.match(body.requestId, /^[0-9a-f-]{36}$/);
});

test('protected routes reject missing and forged tokens', async () => {
  assert.equal((await fetch(`${base}/users/me`)).status, 401);
  assert.equal((await fetch(`${base}/users/me`, { headers: { Authorization: 'Bearer a.b.c' } })).status, 401);
});

test('registration rejects over-long fields with a 400', async () => {
  const valid = { fullName: 'Asha Rao', email: 'asha@college.example', password: 'long-enough', college: 'KIIT University', campusLocation: 'Bhubaneswar' };
  for (const change of [{ fullName: 'x'.repeat(81) }, { password: 'x'.repeat(73) }, { college: 'x'.repeat(121) }]) {
    const response = await fetch(`${base}/auth/register`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...valid, ...change }) });
    assert.equal(response.status, 400);
  }
});

test('the Swiggy callback returns to the first allowed origin', async () => {
  const response = await fetch(`${base}/swiggy/callback?error=access_denied`, { redirect: 'manual' });
  assert.equal(response.headers.get('location'), 'https://campus.example/integrations/swiggy?swiggy_error=authorization_denied');
});

test('unknown API routes return JSON 404', async () => {
  const response = await fetch(`${base}/nope`);
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { message: 'API route not found.' });
});
