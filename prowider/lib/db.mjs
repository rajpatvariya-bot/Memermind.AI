import mongoose from 'mongoose';
import { Provider, Lead, Payment } from './models.mjs';

// Cache connections across hot reloads and warm serverless invocations.
const state = globalThis.__prowiderDb ??= { promise: null };

export async function connectDb() {
  if (!state.promise) {
    state.promise = (async () => {
      if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required');
      await mongoose.connect(process.env.MONGODB_URI, {
        autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 10000,
        maxPoolSize: 10
      });
      // Fail closed until the database has the required unique indexes.
      for (const model of [Provider, Lead, Payment]) {
        try { await model.createCollection(); }
        catch (error) { if (error.code !== 48) throw error; }
        await model.createIndexes();
      }
      return mongoose;
    })().catch(error => { state.promise = null; throw error; });
  }
  return state.promise;
}

export async function transaction(work) {
  await connectDb();
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(() => work(session), {
      readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' },
      readPreference: 'primary'
    });
  } finally { await session.endSession(); }
}
