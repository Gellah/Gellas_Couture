import mongoose from 'mongoose';
const { Schema, model } = mongoose;
const id = Schema.Types.ObjectId;
import { PAYMENT_METHODS, PAYMENT_TYPES } from '../config/constants.js';
const schema = new Schema({
  order: { type: id, ref: 'Order', required: true, index: true },
  customer: { type: id, ref: 'CustomerProfile', required: true, index: true },
  amount: { type: Number, required: true, min: 0.01 },
  method: { type: String, enum: PAYMENT_METHODS, required: true },
  type: { type: String, enum: PAYMENT_TYPES, required: true },
  reference: String,
  note: String,
  paidAt: { type: Date, default: Date.now },
  // Only 'verified' payments count towards an order's balance.
  status: { type: String, enum: ['pending', 'verified', 'rejected'], default: 'pending' },
  // 'manual' today. A gateway (Paystack, Flutterwave...) would set its own name here and verify via webhook.
  provider: { type: String, default: 'manual' },
  providerRef: { type: String, unique: true, sparse: true },
  providerData: Schema.Types.Mixed,
  recordedBy: { type: id, ref: 'User' },
  verifiedBy: { type: id, ref: 'User' },
  verifiedAt: Date,
}, { timestamps: true });
export const Payment = model('Payment', schema);
