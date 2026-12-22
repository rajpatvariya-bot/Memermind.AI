import { Lead } from './models.mjs';
import { connectDb } from './db.mjs';
import { randomUUID } from 'node:crypto';

export async function deliverLead(id) {
  await connectDb();
  const url = process.env.NOTIFICATION_URL;
  if (!url) return;
  const lead = await Lead.findById(id).select('name mobile city serviceType description notifications').lean();
  if (!lead) return;
  for (const item of lead.notifications || []) {
    const now = new Date();
    const token = randomUUID();
    const claimed = await Lead.findOneAndUpdate({
      _id: id, notifications: { $elemMatch: {
        _id: item._id, $or: [
          { state: 'pending', nextAttemptAt: { $lte: now } },
          { state: 'sending', leaseUntil: { $lte: now } }
        ]
      } }
    }, { $set: {
      'notifications.$.state': 'sending', 'notifications.$.leaseToken': token,
      'notifications.$.leaseUntil': new Date(Date.now() + 30000)
    }, $inc: { 'notifications.$.attempts': 1 } }, { new: true }).lean();
    if (!claimed) continue;
    const delivery = claimed.notifications.find(n => String(n._id) === String(item._id));
    let failure;
    try {
      const response = await fetch(url, {
        method: 'POST', signal: AbortSignal.timeout(5000),
        headers: {
          'content-type': 'application/json',
          'idempotency-key': String(id) + ':' + String(delivery.providerId),
          ...(process.env.NOTIFICATION_TOKEN ? { authorization: 'Bearer ' + process.env.NOTIFICATION_TOKEN } : {})
        },
        body: JSON.stringify({ leadId: String(id), providerId: String(delivery.providerId),
          name: lead.name, mobile: lead.mobile, city: lead.city, serviceType: lead.serviceType,
          description: lead.description })
      });
      if (!response.ok) throw new Error('HTTP ' + response.status);
    } catch (error) { failure = String(error.message).slice(0, 200); }
    const delay = Math.min(3600000, 1000 * 2 ** Math.min(delivery.attempts, 12));
    await Lead.updateOne({ _id: id, notifications: { $elemMatch: { _id: item._id, leaseToken: token } } }, {
      $set: failure ? { 'notifications.$.state': 'pending', 'notifications.$.lastError': failure,
        'notifications.$.nextAttemptAt': new Date(Date.now() + delay) } : { 'notifications.$.state': 'sent' },
      $unset: { 'notifications.$.leaseToken': '', 'notifications.$.leaseUntil': '' }
    });
  }
}

export async function retryNotifications() {
  await connectDb();
  const now = new Date();
  const leads = await Lead.find({ notifications: { $elemMatch: { $or: [
    { state: 'pending', nextAttemptAt: { $lte: now } },
    { state: 'sending', leaseUntil: { $lte: now } }
  ] } } }).select('_id').limit(20).lean();
  const deadline = Date.now() + 40000;
  let examined = 0;
  for (const lead of leads) {
    if (Date.now() >= deadline) break;
    await deliverLead(lead._id);
    examined++;
  }
  return { examined };
}
