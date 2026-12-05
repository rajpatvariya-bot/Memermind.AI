import 'dotenv/config';
import { createApp } from '../server/src/app.js';
import { connectDatabase, hasMongoUri } from '../server/src/services/database.js';
import mongoose from 'mongoose';

const app = createApp();
let connectPromise = null;

export default async function handler(req, res) {
  // Normalize double /api prefix if rewritten by Vercel
  if (req.url && req.url.startsWith('/api/api/')) {
    req.url = req.url.replace('/api/api', '/api');
  }

  // Ensure MongoDB connection is active in serverless context
  if (hasMongoUri() && mongoose.connection.readyState !== 1) {
    try {
      if (mongoose.connection.readyState === 2) {
        await mongoose.connection.asPromise();
      } else {
        if (!connectPromise) {
          connectPromise = connectDatabase().finally(() => {
            connectPromise = null;
          });
        }
        await connectPromise;
      }
    } catch (error) {
      console.error('[database] Serverless connection error:', error.message);
    }
  }

  return app(req, res);
}
