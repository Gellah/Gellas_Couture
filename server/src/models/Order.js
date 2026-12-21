import mongoose from 'mongoose';
const { Schema, model } = mongoose;
const id = Schema.Types.ObjectId;
import { CATEGORIES, STAGES, ORDER_STATUSES } from '../config/constants.js';
const schema = new Schema({
  orderNumber: { type: String, required: true, unique: true },
  customer: { type: id, ref: 'CustomerProfile', required: true, index: true },
  category: { type: String, enum: CATEGORIES, required: true },
  title: { type: String, required: true },
  measurements: { type: Schema.Types.Mixed }, // frozen snapshot of what this garment is cut to
  // The design brief (what used to be a separate "style submission")
  description: String,
  fabric: String,
  colours: String,
  instructions: String,
  otherDetails: String,
  links: [String],
  images: [{ _id: false, url: String, publicId: String, originalName: String, size: Number, provider: String }],
  estimatedCompletion: Date,
  status: { type: String, enum: ORDER_STATUSES, default: 'active' },
  stage: { type: String, enum: STAGES, default: STAGES[0] },
  assignedTo: String,
  totalCost: { type: Number, default: 0, min: 0 },
  amountPaid: { type: Number, default: 0 },
  paymentStatus: { type: String, enum: ['unpriced', 'unpaid', 'partial', 'paid'], default: 'unpriced' },
  delivery: { method: String, address: String, deliveredAt: Date },
  cancelReason: String,
}, { timestamps: true });
export const Order = model('Order', schema);
