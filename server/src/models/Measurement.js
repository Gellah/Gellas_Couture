import mongoose from 'mongoose';
const { Schema, model } = mongoose;
const id = Schema.Types.ObjectId;
import { CATEGORIES } from '../config/constants.js';
// One document per customer: the current measurements. Every change is also appended to MeasurementHistory.
const schema = new Schema({
  customer: { type: id, ref: 'CustomerProfile', required: true, unique: true },
  category: { type: String, enum: CATEGORIES, required: true },
  unit: { type: String, enum: ['in', 'cm'], required: true },
  values: { type: Schema.Types.Mixed, default: {} },
  other: String,
  takenAt: { type: Date, default: Date.now },
  verified: { type: Boolean, default: false },
  verifiedAt: Date,
  verifiedBy: { type: id, ref: 'User' },
  currentVersion: { type: id, ref: 'MeasurementHistory' },
}, { timestamps: true, minimize: false });
export const Measurement = model('Measurement', schema);
