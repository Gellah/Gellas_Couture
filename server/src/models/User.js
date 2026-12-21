import mongoose from 'mongoose';
const { Schema, model } = mongoose;
const id = Schema.Types.ObjectId;
import { PERMISSIONS } from '../config/constants.js';
const schema = new Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, select: false },
  name: { type: String, required: true, trim: true },
  role: { type: String, enum: ['customer', 'admin'], default: 'customer' },
  isSuperAdmin: { type: Boolean, default: false },
  permissions: [{ type: String, enum: PERMISSIONS }],
  isActive: { type: Boolean, default: true },
  tokenVersion: { type: Number, default: 0 },
  resetTokenHash: { type: String, select: false },
  resetTokenExpires: { type: Date, select: false },
}, { timestamps: true });
schema.set('toJSON', { transform: (_d, r) => { delete r.password; delete r.resetTokenHash; delete r.resetTokenExpires; delete r.tokenVersion; return r; } });
export const User = model('User', schema);
