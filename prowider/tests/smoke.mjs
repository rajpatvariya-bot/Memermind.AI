// Run against an isolated, seeded development database and a running app.
import assert from 'node:assert/strict';
import { randomUUID, createHmac } from 'node:crypto';
const base = process.env.SMOKE_BASE_URL || 'http://127.0.0.1:3000';
async function post(path, body, headers = {}) {
  return fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
}
const dashboard = await fetch(base + '/api/providers').then(r => r.json());
assert.equal(dashboard.providers.length, 8);
assert.equal((await fetch(base + '/dashboard')).status, 200);
assert.equal((await fetch(base + '/request-service')).status, 200);
assert.equal((await post('/api/tools/action', { action: 'batch' })).status, 401);
const login = await post('/api/tools/login', { passcode: process.env.TEST_PASSCODE });
assert.equal(login.status, 200);
const cookie = login.headers.get('set-cookie').split(';')[0];
assert.equal((await post('/api/tools/action', { action: 'bad-signature' }, { cookie })).status, 200);
const lead = { name: 'Smoke Test', mobile: '8' + String(Date.now()).slice(-10), city: 'Pune', serviceType: 1, description: 'Smoke test request' };
const responses = await Promise.all([post('/api/leads', lead), post('/api/leads', lead)]);
assert.deepEqual(responses.map(r => r.status).sort(), [201, 409]);
const payment = await post('/api/subscribe', { providerId: dashboard.providers[0].id }).then(r => r.json());
const event = { ...payment, eventId: randomUUID() };
const signature = createHmac('sha256', process.env.WEBHOOK_SECRET).update(JSON.stringify(event)).digest('hex');
assert.equal((await post('/api/webhook/payment-success', event, { 'x-payment-signature': signature })).status, 200);
const replay = await post('/api/webhook/payment-success', event, { 'x-payment-signature': signature }).then(r => r.json());
assert.equal(replay.duplicate, true);
console.log('HTTP smoke tests passed.');
