// Usage: npm run create-admin -- owner@example.com "StrongPassword123" "Gella"
import mongoose from 'mongoose';
import { assertEnv } from '../src/config/env.js';
import { connectDB } from '../src/config/db.js';
import { User } from '../src/models/index.js';
import { hashPassword } from '../src/services/accounts.js';

const [email, password, name = 'Owner'] = process.argv.slice(2);
if (!email || !password || password.length < 8) {
  console.error('Usage: npm run create-admin -- <email> <password, 8+ characters> ["Name"]');
  process.exit(1);
}
assertEnv();
await connectDB();
if (await User.exists({ email: email.toLowerCase() })) console.error('An account with that email already exists.');
else {
  await User.create({ email, name, password: await hashPassword(password), role: 'admin', isSuperAdmin: true });
  console.log(`Owner account created: ${email}`);
}
await mongoose.disconnect();
