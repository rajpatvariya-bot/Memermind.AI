import test from 'node:test';
import assert from 'node:assert/strict';
import { leadInput, subscribeInput } from '../lib/validation.mjs';
import { signBody, processWebhook } from '../lib/payments.mjs';
import { issueToken, validToken } from '../lib/auth.mjs';

test('lead validation normalizes mobile and rejects invalid service', () => {
  const input = { name: ' Alice ', mobile: '+123 456-78901', city: 'Pune', serviceType: '2', description: 'Repair service' };
  assert.equal(leadInput.parse(input).mobile, '12345678901');
  assert.equal(leadInput.parse(input).serviceType, 2);
  assert.equal(leadInput.safeParse({ ...input, serviceType: 4 }).success, false);
  assert.equal(subscribeInput.safeParse({ providerId: '0123456789abcdef01234567' }).success, true);
});
test('webhook verifies exact bytes and rejects invalid signatures', async () => {
  process.env.WEBHOOK_SECRET = 'unit-test-secret';
  const body = Buffer.from('{"eventId":"example"}');
  assert.notEqual(signBody(body), signBody(Buffer.from('{"eventId": "example"}')));
  await assert.rejects(processWebhook(body, 'bad'), e => e.status === 401);
});
test('tools token is authenticated', () => {
  process.env.TEST_PASSCODE = 'unit-test-passcode';
  const token = issueToken();
  assert.equal(validToken(token), true);
  assert.equal(validToken(token + 'x'), false);
});
