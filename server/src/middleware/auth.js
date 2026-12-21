import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User, CustomerProfile } from '../models/index.js';
import { ApiError } from '../utils/errors.js';

export async function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) throw new ApiError(401, 'Authentication required');
  let payload;
  try { payload = jwt.verify(header.slice(7), env.jwtSecret, { algorithms: ['HS256'] }); }
  catch { throw new ApiError(401, 'Invalid or expired token'); }
  const user = await User.findById(payload.sub).select('+tokenVersion');
  if (!user || user.tokenVersion !== payload.v) throw new ApiError(401, 'Session is no longer valid. Please log in again');
  if (!user.isActive) throw new ApiError(403, 'This account has been deactivated');
  req.user = user;
  next();
}

export async function requireCustomer(req, _res, next) {
  if (req.user.role !== 'customer') throw new ApiError(403, 'This endpoint is for customer accounts');
  req.customer = await CustomerProfile.findOne({ user: req.user._id });
  if (!req.customer) throw new ApiError(403, 'Customer profile not found');
  next();
}

export function requireAdmin(req, _res, next) {
  if (req.user.role !== 'admin') throw new ApiError(403, 'Administrator access required');
  next();
}

export const can = (permission) => (req, _res, next) => {
  if (req.user.isSuperAdmin || req.user.permissions.includes(permission)) return next();
  throw new ApiError(403, `You do not have the "${permission}" permission`);
};

export function requireSuperAdmin(req, _res, next) {
  if (!req.user.isSuperAdmin) throw new ApiError(403, 'Only the owner (super admin) can do this');
  next();
}
