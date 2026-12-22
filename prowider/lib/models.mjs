import mongoose from 'mongoose';
const { Schema } = mongoose;
const options = { versionKey: false, strict: 'throw' };

const providerSchema = new Schema({
  name: { type: String, required: true, unique: true },
  active: { type: Boolean, default: true, required: true },
  monthlyQuota: { type: Number, default: 10, min: 0, required: true },
  leadsThisMonth: { type: Number, default: 0, min: 0, required: true }
}, options);

// Delivery state lives on the lead so the outbox needs no fourth collection.
const deliverySchema = new Schema({
  providerId: { type: Schema.Types.ObjectId, required: true },
  state: { type: String, enum: ['pending', 'sending', 'sent'], default: 'pending' },
  attempts: { type: Number, default: 0 },
  nextAttemptAt: { type: Date, default: Date.now },
  leaseUntil: Date, leaseToken: String, lastError: String
}, { ...options, _id: true });

const leadSchema = new Schema({
  name: { type: String, required: true },
  mobile: { type: String, required: true },
  city: { type: String, required: true },
  serviceType: { type: Number, enum: [1, 2, 3], required: true },
  description: { type: String, required: true },
  assignedProviders: [{ type: Schema.Types.ObjectId, ref: 'Provider' }],
  status: { type: String, enum: ['assigned', 'pending', 'duplicate'], required: true },
  reason: { type: String, required: function () { return this.status === 'pending'; } },
  notifications: { type: [deliverySchema], default: undefined },
  createdAt: { type: Date, default: Date.now }
}, options);
leadSchema.index({ mobile: 1, serviceType: 1 }, { unique: true, name: 'unique_mobile_service' });
leadSchema.index({ createdAt: -1, _id: -1 });

const paymentSchema = new Schema({
  providerId: { type: Schema.Types.ObjectId, ref: 'Provider', required: true },
  amount: { type: Number, required: true, min: 1 },
  signature: String,
  eventId: String,
  status: { type: String, enum: ['pending', 'succeeded'], default: 'pending' },
  createdAt: { type: Date, default: Date.now }
}, options);
// Pending payments have no eventId yet.
paymentSchema.index({ eventId: 1 }, {
  unique: true, name: 'unique_payment_event',
  partialFilterExpression: { eventId: { $type: 'string' } }
});

export const Provider = mongoose.models.Provider || mongoose.model('Provider', providerSchema);
export const Lead = mongoose.models.Lead || mongoose.model('Lead', leadSchema);
export const Payment = mongoose.models.Payment || mongoose.model('Payment', paymentSchema);
