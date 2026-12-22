import { Lead, Provider } from './models.mjs';
import { transaction, connectDb } from './db.mjs';
import { leadInput, HttpError } from './validation.mjs';
import { deliverLead } from './notifications.mjs';

const mandatory = { 1: [1], 2: [5], 3: [1, 4] };

export async function createLead(input) {
  const data = leadInput.parse(input);
  let result;
  try {
    result = await transaction(async session => {
      const providers = await Provider.find().sort({ leadsThisMonth: 1, name: 1, _id: 1 }).session(session).lean();
      const required = mandatory[data.serviceType].map(n => ({
        name: 'Provider ' + n, provider: providers.find(p => p.name === 'Provider ' + n)
      }));
      let reason;
      for (const { name, provider } of required) {
        if (!provider) { reason = name + ' is missing'; break; }
        if (!provider.active) { reason = name + ' is inactive'; break; }
        if (provider.leadsThisMonth >= provider.monthlyQuota) { reason = name + ' has reached its monthly quota'; break; }
      }
      const chosen = reason ? [] : required.map(item => item.provider);
      if (!reason) {
        for (const p of providers) {
          if (chosen.length === 3) break;
          if (p.active && p.leadsThisMonth < p.monthlyQuota && !chosen.some(c => String(c._id) === String(p._id))) chosen.push(p);
        }
        if (chosen.length < 3) { reason = 'Fewer than three active providers have available quota'; chosen.length = 0; }
      }
      // All writes participate in the same transaction. Concurrent writes to a
      // selected provider cause a write conflict and the driver retries the snapshot.
      for (const p of chosen) {
        const update = await Provider.updateOne({
          _id: p._id, active: true, leadsThisMonth: { $lt: p.monthlyQuota },
          monthlyQuota: p.monthlyQuota
        }, { $inc: { leadsThisMonth: 1 } }, { session });
        if (update.modifiedCount !== 1) throw new Error('Provider quota changed; retry the request');
      }
      const [lead] = await Lead.create([{
        ...data, assignedProviders: chosen.map(p => p._id),
        status: reason ? 'pending' : 'assigned',
        ...(reason ? { reason } : {}),
        ...(chosen.length ? { notifications: chosen.map(p => ({ providerId: p._id })) } : {})
      }], { session });
      return {
        id: String(lead._id), status: lead.status, ...(reason ? { reason } : {}),
        assignedProviders: chosen.map(p => ({ id: String(p._id), name: p.name }))
      };
    });
  } catch (error) {
    if (error.code === 11000 && (error.keyPattern?.mobile || error.message?.includes('unique_mobile_service')))
      throw new HttpError(409, 'A lead already exists for this mobile number and service type.');
    throw error;
  }
  // Delivery is outside the transaction. A failed attempt remains in the outbox.
  if (result.status === 'assigned') {
    try { await deliverLead(result.id); }
    catch (error) { console.error('Notification deferred', error.message); }
  }
  return result;
}

export async function dashboardData(params) {
  await connectDb();
  const page = Math.max(1, Math.min(100000, Number.parseInt(params.get('page') || '1', 10) || 1));
  const limit = 15;
  const filter = {};
  const search = (params.get('search') || '').trim().slice(0, 100);
  if (search) {
    const escaped = Array.from(search, c => '.*+?^${}()|[]'.includes(c) || c.charCodeAt(0) === 92
      ? String.fromCharCode(92) + c : c).join('');
    filter.$or = [{ name: { $regex: escaped, $options: 'i' } }, { mobile: { $regex: escaped } }];
  }
  const status = params.get('status');
  if (['assigned', 'pending', 'duplicate'].includes(status)) filter.status = status;
  const service = Number(params.get('serviceType'));
  if ([1, 2, 3].includes(service)) filter.serviceType = service;
  const [providers, leads, total, counts] = await Promise.all([
    Provider.find().sort({ name: 1 }).lean(),
    Lead.find(filter).select('-notifications').populate('assignedProviders', 'name')
      .sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Lead.countDocuments(filter),
    Lead.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }])
  ]);
  const count = status => counts.find(c => c._id === status)?.count || 0;
  return {
    providers: providers.map(p => ({ id: String(p._id), name: p.name, active: p.active,
      monthlyQuota: p.monthlyQuota, leadsThisMonth: p.leadsThisMonth,
      remainingQuota: Math.max(0, p.monthlyQuota - p.leadsThisMonth),
      usagePercent: p.monthlyQuota ? Math.min(100, Math.round(p.leadsThisMonth / p.monthlyQuota * 100)) : 0 })),
    metrics: { total: counts.reduce((sum, c) => sum + c.count, 0), assigned: count('assigned'),
      pending: count('pending'), remaining: providers.filter(p => p.active).reduce((sum, p) => sum + Math.max(0, p.monthlyQuota - p.leadsThisMonth), 0) },
    leads: leads.map(l => ({ ...l, id: String(l._id), _id: undefined })),
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) }
  };
}
