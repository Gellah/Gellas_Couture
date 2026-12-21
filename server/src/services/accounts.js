import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { createHash, randomBytes } from 'node:crypto';
import { env } from '../config/env.js';
import { User, CustomerProfile, nextNumber } from '../models/index.js';
import { conflict } from '../utils/errors.js';

export const hashPassword = (p) => bcrypt.hash(p, 12);
export const signToken = (user) => jwt.sign({ sub: String(user._id), v: user.tokenVersion }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
export const sha256 = (s) => createHash('sha256').update(s).digest('hex');

export async function issuePasswordLink(user, minutes = 30) {
  const token = randomBytes(32).toString('hex');
  await User.updateOne({ _id: user._id }, { resetTokenHash: sha256(token), resetTokenExpires: new Date(Date.now() + minutes * 60000) });
  return { token, link: `${env.clientUrl}/reset-password?token=${token}` };
}

export async function createCustomer(data, password) {
  if (await User.exists({ email: data.email })) throw conflict('An account with that email already exists');
  const user = await User.create({ email: data.email, name: data.fullName, password: await hashPassword(password) });
  try {
    const profile = await CustomerProfile.create({ ...data, user: user._id, customerId: await nextNumber('GC') });
    return { user, profile };
  } catch (e) { await User.deleteOne({ _id: user._id }); throw e; }
}
