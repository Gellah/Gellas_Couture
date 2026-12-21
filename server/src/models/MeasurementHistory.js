import mongoose from 'mongoose';
const { Schema, model } = mongoose;
const id = Schema.Types.ObjectId;
const schema = new Schema({
  customer: { type: id, ref: 'CustomerProfile', required: true, index: true },
  category: String,
  unit: String,
  values: Schema.Types.Mixed,
  other: String,
  takenAt: Date,
  updatedBy: { type: id, ref: 'User' },
  updatedByRole: { type: String, enum: ['customer', 'admin'] },
  verified: { type: Boolean, default: false },
  verifiedAt: Date,
}, { timestamps: true, minimize: false });
export const MeasurementHistory = model('MeasurementHistory', schema);
