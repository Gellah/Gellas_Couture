import 'dotenv/config';

const e = process.env;
export const env = {
  nodeEnv: e.NODE_ENV || 'development',
  isProd: e.NODE_ENV === 'production',
  port: Number(e.PORT) || 5050,
  mongoUri: e.MONGODB_URI,
  jwtSecret: e.JWT_SECRET,
  jwtExpiresIn: e.JWT_EXPIRES_IN || '7d',
  clientUrl: (e.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, ''),
  cloudinary: {
    cloud_name: e.CLOUDINARY_CLOUD_NAME,
    api_key: e.CLOUDINARY_API_KEY,
    api_secret: e.CLOUDINARY_API_SECRET,
  },
  paystack: { secretKey: e.PAYSTACK_SECRET_KEY, baseUrl: (e.PAYSTACK_BASE_URL || 'https://api.paystack.co').replace(/\/$/, '') },
  smtp: { host: e.SMTP_HOST, port: Number(e.SMTP_PORT) || 587, user: e.SMTP_USER, pass: e.SMTP_PASS },
  mailFrom: e.MAIL_FROM || "Gella's Couture <no-reply@example.com>",
  exposeResetToken: e.NODE_ENV === 'development' && e.EXPOSE_RESET_TOKEN === 'true',
  rateLimitMax: Number(e.RATE_LIMIT_MAX) || 1000,
  authRateLimitMax: Number(e.AUTH_RATE_LIMIT_MAX) || 100,
  trustProxy: Number(e.TRUST_PROXY) || 0,
};

export function assertEnv() {
  const problems = [];
  if (!env.mongoUri) problems.push('MONGODB_URI is not set');
  if (!env.jwtSecret || env.jwtSecret.length < 32) problems.push('JWT_SECRET must be set (32+ characters)');
  if (env.isProd && !env.cloudinary.cloud_name) problems.push('CLOUDINARY_* must be set in production');
  if (problems.length) {
    console.error('Configuration error (check server/.env):\n - ' + problems.join('\n - '));
    process.exit(1);
  }
}
