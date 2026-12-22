import { createHmac } from 'node:crypto';
import { equalSecret } from './payments.mjs';
import { HttpError } from './validation.mjs';

export const cookieName = 'prowider_tools';
function mac(value) {
  if (!process.env.TEST_PASSCODE) throw new Error('TEST_PASSCODE is required');
  return createHmac('sha256', process.env.TEST_PASSCODE).update('prowider-tools:' + value).digest('hex');
}
export function issueToken() {
  const expiry = String(Date.now() + 8 * 3600000);
  return expiry + '.' + mac(expiry);
}
export function validToken(token) {
  if (!process.env.TEST_PASSCODE || !token) return false;
  const [expiry, signature, extra] = token.split('.');
  return !extra && /^[0-9]+$/.test(expiry || '') && Number(expiry) > Date.now() && equalSecret(mac(expiry), signature);
}
export function authorizeTools(request) {
  const token = (request.headers.get('cookie') || '').split(';').map(s => s.trim())
    .find(s => s.startsWith(cookieName + '='))?.slice(cookieName.length + 1);
  if (!validToken(token)) throw new HttpError(401, 'Sign in to use test tools');
}
export function sameOrigin(request) {
  const origin = request.headers.get('origin');
  if (request.headers.get('sec-fetch-site') === 'cross-site' || (origin && origin !== new URL(request.url).origin))
    throw new HttpError(403, 'Cross-origin request rejected');
}
