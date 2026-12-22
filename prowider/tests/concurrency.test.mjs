import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { connectDb } from '../lib/db.mjs';
import { Provider, Lead, Payment } from '../lib/models.mjs';
import { createLead } from '../lib/distribution.mjs';
import { subscribe, processWebhook, signBody } from '../lib/payments.mjs';

// Always use a newly named database. Never drop the database named in the URI.
test('transactions enforce uniqueness, quotas and webhook idempotency', {
  skip: !process.env.TEST_MONGODB_URI && 'Set TEST_MONGODB_URI to a replica set URI'
}, async () => {
  const uri = new URL(process.env.TEST_MONGODB_URI);
  const dbName = 'prowider_test_' + randomUUID().replaceAll('-', '');
  uri.pathname = '/' + dbName;
  process.env.MONGODB_URI = uri.toString();
  process.env.WEBHOOK_SECRET = 'integration-test-secret';
  delete process.env.NOTIFICATION_URL;
  try {
    await connectDb();
    for (let n = 1; n <= 8; n++) await Provider.create({ name: 'Provider ' + n });
    const make = (mobile, serviceType = 1) => createLead({
      name: 'Test customer', mobile, city: 'Pune', serviceType, description: 'Test service request'
    });
    const results = await Promise.all(Array.from({ length: 20 }, (_, i) => make('90000000' + String(i).padStart(2, '0'))));
    assert.equal(results.filter(r => r.status === 'assigned').length, 10);
    assert.equal(results.filter(r => r.status === 'pending').length, 10);
    for (const result of results.filter(r => r.status === 'assigned')) {
      assert.equal(new Set(result.assignedProviders.map(p => p.id)).size, 3);
      assert.ok(result.assignedProviders.some(p => p.name === 'Provider 1'));
    }
    const duplicates = await Promise.allSettled(Array.from({ length: 20 }, () => make('9111111111', 3)));
    assert.equal(duplicates.filter(r => r.status === 'fulfilled').length, 1);
    assert.equal(duplicates.filter(r => r.status === 'rejected' && r.reason.status === 409).length, 19);
    assert.equal(await Lead.countDocuments({ mobile: '9111111111', serviceType: 3 }), 1);
    const providers = await Provider.find().lean();
    assert.ok(providers.every(p => p.leadsThisMonth <= p.monthlyQuota));
    const leads = await Lead.find().lean();
    for (const p of providers) assert.equal(p.leadsThisMonth,
      leads.filter(l => l.assignedProviders.some(id => String(id) === String(p._id))).length);
    const provider = providers.find(p => p.name === 'Provider 1');
    const payment = await subscribe(String(provider._id));
    const raw = Buffer.from(JSON.stringify({ ...payment, eventId: randomUUID() }));
    const outcomes = await Promise.all(Array.from({ length: 10 }, () => processWebhook(raw, signBody(raw))));
    assert.equal(outcomes.filter(o => !o.duplicate).length, 1);
    assert.equal((await Provider.findById(provider._id)).leadsThisMonth, 0);
    await Provider.updateOne({ _id: provider._id }, { $inc: { leadsThisMonth: 1 } });
    assert.equal((await processWebhook(raw, signBody(raw))).duplicate, true);
    assert.equal((await Provider.findById(provider._id)).leadsThisMonth, 1);
    assert.equal(await Payment.countDocuments({ status: 'succeeded' }), 1);
    await Provider.updateOne({ name: 'Provider 5' }, { $set: { active: false } });
    const inactive = await make('9222222222', 2);
    assert.equal(inactive.status, 'pending');
    assert.match(inactive.reason, /Provider 5.*inactive/);
    await Provider.updateOne({ name: 'Provider 4' }, { $set: { leadsThisMonth: 10 } });
    const full = await make('9333333333', 3);
    assert.equal(full.status, 'pending');
    assert.match(full.reason, /Provider 4.*quota/);
  } finally {
    if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
