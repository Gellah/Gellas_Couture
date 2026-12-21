import mongoose from 'mongoose';
import { env } from './env.js';
import '../models/index.js';

export async function connectDB() {
  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 10000 });
  console.log(`MongoDB connected: ${mongoose.connection.name}`);
  // Make the database indexes match the code. This removes leftover unique indexes from older
  // versions (for example a unique "orderId" index) that would block new records.
  for (const model of Object.values(mongoose.models)) {
    try {
      const dropped = await model.syncIndexes();
      if (dropped?.length) console.log(`Removed old indexes on ${model.collection.name}: ${dropped.join(', ')}`);
    } catch (e) { console.error(`Could not sync indexes on ${model.collection.name}:`, e.message); }
  }
}
