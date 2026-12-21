import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from './config/env.js';
import routes from './routes/index.js';
import { errorHandler } from './middleware/error.js';
import { uploadDir } from './services/storage.js';

const app = express();
app.set('trust proxy', env.trustProxy);
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: { directives: {
    imgSrc: ["'self'", 'data:', 'blob:', 'https://res.cloudinary.com'],
    styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
    fontSrc: ["'self'", 'https://fonts.gstatic.com'],
    upgradeInsecureRequests: env.isProd ? [] : null,
  } },
}));
app.use(cors({ origin: env.clientUrl }));
// rawBody is kept so webhook signatures (Paystack) can be checked against the exact bytes received.
app.use(express.json({ limit: '100kb', verify: (req, _res, buf) => { req.rawBody = buf; } }));
if (!env.isProd) app.use('/uploads', express.static(uploadDir));

app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: env.rateLimitMax, standardHeaders: true, legacyHeaders: false,
  message: { success: false, message: 'Too many requests. Please slow down' } }), routes);
app.use('/api', (req, res) => res.status(404).json({ success: false, message: `No endpoint: ${req.method} ${req.originalUrl}` }));

// In production, Express also serves the built React app.
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
if (env.isProd && existsSync(dist)) {
  app.use(express.static(dist));
  app.get('/{*path}', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}
app.use(errorHandler);
export default app;
