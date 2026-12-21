import mongoose from 'mongoose';
const { Schema, model } = mongoose;
const id = Schema.Types.ObjectId;
import { STYLE_STATUSES } from '../config/constants.js';
const schema = new Schema({
  customer: { type: id, ref: 'CustomerProfile', required: true, index: true },
  title: { type: String, required: true },
  description: String,
  instructions: String,
  fabric: String,
  colours: String,
  otherDetails: String,
  links: [String],
  images: [{ _id: false, url: String, publicId: String, originalName: String, size: Number, provider: String }],
  status: { type: String, enum: STYLE_STATUSES, default: 'submitted' },
  adminFeedback: String,
}, { timestamps: true });
export const StyleSubmission = model('StyleSubmission', schema);
