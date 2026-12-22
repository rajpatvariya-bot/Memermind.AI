import { loadEnvFile } from 'node:process';
import mongoose from 'mongoose';
import { connectDb } from '../lib/db.mjs';
import { Provider } from '../lib/models.mjs';
try { loadEnvFile('.env.local'); } catch (error) { if (error.code !== 'ENOENT') throw error; }
try {
  await connectDb();
  for (let n = 1; n <= 8; n++) {
    try {
      await Provider.updateOne({ name: 'Provider ' + n }, {
        $setOnInsert: { name: 'Provider ' + n, active: true, monthlyQuota: 10, leadsThisMonth: 0 }
      }, { upsert: true });
    } catch (error) { if (error.code !== 11000) throw error; }
  }
  console.log('Providers 1–8 are seeded. Existing provider settings were preserved.');
} finally { await mongoose.disconnect(); }
