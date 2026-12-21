import { env, assertEnv } from './config/env.js';
import { connectDB } from './config/db.js';
import app from './app.js';

assertEnv();
try {
  await connectDB();
} catch (e) {
  console.error(`Could not connect to MongoDB: ${e.message}\nCheck MONGODB_URI, your database user's password, and Atlas > Network Access (your IP must be allowed).`);
  process.exit(1);
}
app.listen(env.port, () => console.log(`Gella's Couture API running at http://localhost:${env.port}/api`));
