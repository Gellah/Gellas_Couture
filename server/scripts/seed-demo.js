// DEVELOPMENT ONLY. Adds clearly labelled sample website text and testimonials so the homepage isn't empty
// while you try things out. The app itself never reads hardcoded data. Remove with: npm run seed:demo -- --remove
import mongoose from 'mongoose';
import { env, assertEnv } from '../src/config/env.js';
import { connectDB } from '../src/config/db.js';
import { Testimonial } from '../src/models/index.js';

if (env.isProd) { console.error('Refusing to seed demo data with NODE_ENV=production'); process.exit(1); }
assertEnv();
await connectDB();
const detail = 'Sample data - delete before launch';
await Testimonial.deleteMany({ detail });
if (!process.argv.includes('--remove')) {
  await Testimonial.insertMany([
    { name: 'Sample Client One', quote: 'This is a placeholder testimonial so you can see how reviews look on the homepage.', detail },
    { name: 'Sample Client Two', quote: 'Replace these with words from your real customers under Admin > Website.', detail },
  ]);
  console.log('Demo testimonials added.');
} else console.log('Demo testimonials removed.');
await mongoose.disconnect();
