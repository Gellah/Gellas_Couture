import mongoose from 'mongoose';
const { Schema, model } = mongoose;
const id = Schema.Types.ObjectId;
import { STAGES } from '../config/constants.js';
const schema = new Schema({
  order: { type: id, ref: 'Order', required: true, index: true },
  stage: { type: String, enum: STAGES, required: true },
  note: String,
  visibleToCustomer: { type: Boolean, default: true },
  delay: String,
  estimatedCompletion: Date,
  by: { type: id, ref: 'User' },
}, { timestamps: true });
export const ProductionUpdate = model('ProductionUpdate', schema);
