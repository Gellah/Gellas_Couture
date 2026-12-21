import mongoose from 'mongoose';
const { Schema, model } = mongoose;
const id = Schema.Types.ObjectId;
import { APPOINTMENT_TYPES, APPOINTMENT_STATUSES } from '../config/constants.js';
const slot = new Schema({
  start: { type: Date, required: true, unique: true },
  end: { type: Date, required: true },
  status: { type: String, enum: ['open', 'booked'], default: 'open' },
}, { timestamps: true });
export const AppointmentSlot = model('AppointmentSlot', slot);

const schema = new Schema({
  customer: { type: id, ref: 'CustomerProfile', required: true, index: true },
  slot: { type: id, ref: 'AppointmentSlot' },
  start: { type: Date, required: true },
  end: { type: Date, required: true },
  type: { type: String, enum: APPOINTMENT_TYPES, required: true },
  purpose: { type: String, required: true },
  notes: String,
  adminNotes: String,
  status: { type: String, enum: APPOINTMENT_STATUSES, default: 'pending' },
}, { timestamps: true });
export const Appointment = model('Appointment', schema);
