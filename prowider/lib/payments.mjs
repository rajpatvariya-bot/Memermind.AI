import { createHmac, timingSafeEqual } from 'node:crypto';
import { Provider, Payment } from './models.mjs';
import { connectDb, transaction } from './db.mjs';
import { eventInput, HttpError } from './validation.mjs';

export function signBody(raw) {
  if (!process.env.WEBHOOK_SECRET) throw new Error('WEBHOOK_SECRET is required');
  return createHmac('sha256', process.env.WEBHOOK_SECRET).update(raw).digest('hex');
}
export function equalSecret(a, b) {
  const x = Buffer.from(a || ''), y = Buffer.from(b || '');
  return x.length > 0 && x.length === y.length && timingSafeEqual(x, y);
}
export async function subscribe(providerId) {
  await connectDb();
  const provider = await Provider.findById(providerId).lean();
  if (!provider) throw new HttpError(404, 'Provider not found');
  const amount = Number(process.env.SUBSCRIPTION_AMOUNT || 1000);
  if (!Number.isSafeInteger(amount) || amount < 1) throw new Error('Invalid SUBSCRIPTION_AMOUNT');
  const payment = await Payment.create({ providerId, amount, status: 'pending' });
  return { reference: String(payment._id), providerId, amount };
}
export async function processWebhook(raw, signature) {
  if (!equalSecret(signBody(raw), signature)) throw new HttpError(401, 'Invalid webhook signature');
  let body;
  try { body = JSON.parse(Buffer.from(raw).toString('utf8')); }
  catch { throw new HttpError(400, 'Invalid JSON body'); }
  const event = eventInput.parse(body);
  try {
    return await transaction(async session => {
      if (await Payment.exists({ eventId: event.eventId }).session(session)) return { duplicate: true };
      const payment = await Payment.findById(event.reference).session(session);
      if (!payment || String(payment.providerId) !== event.providerId || payment.amount !== event.amount)
        throw new HttpError(404, 'Matching payment reference not found');
      if (payment.status !== 'pending') throw new HttpError(409, 'Payment reference has already been used');
      payment.eventId = event.eventId;
      payment.signature = signature;
      payment.status = 'succeeded';
      await payment.save({ session });
      const updated = await Provider.updateOne({ _id: payment.providerId }, { $set: { leadsThisMonth: 0 } }, { session });
      if (!updated.matchedCount) throw new HttpError(404, 'Provider not found');
      return { duplicate: false };
    });
  } catch (error) {
    if (error.code === 11000 && (error.keyPattern?.eventId || error.message?.includes('unique_payment_event')))
      return { duplicate: true };
    throw error;
  }
}
