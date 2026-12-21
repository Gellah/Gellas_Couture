import mongoose from 'mongoose';
const { Schema, model } = mongoose;
const id = Schema.Types.ObjectId;
import { CATEGORIES } from '../config/constants.js';
const schema = new Schema({
  user: { type: id, ref: 'User', required: true, unique: true },
  customerId: { type: String, required: true, unique: true },
  fullName: { type: String, required: true },
  email: { type: String, required: true },
  phone: { type: String, required: true },
  address: { type: String, required: true },
  category: { type: String, enum: CATEGORIES, required: true },
  dateOfBirth: Date,
  otherInfo: String,
  adminNotes: { type: String, select: false },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });
export const CustomerProfile = model('CustomerProfile', schema);
