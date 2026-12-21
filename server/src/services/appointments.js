import { AppointmentSlot } from '../models/index.js';
import { conflict } from '../utils/errors.js';

// Atomic: only one request can flip a slot from open to booked, so two people can't get the same time.
export async function bookSlot(id) {
  const slot = await AppointmentSlot.findOneAndUpdate(
    { _id: id, status: 'open', start: { $gt: new Date() } }, { $set: { status: 'booked' } }, { returnDocument: 'after' });
  if (!slot) throw conflict('That time slot is no longer available. Please choose another');
  return slot;
}
export async function releaseSlot(id) {
  if (id) await AppointmentSlot.updateOne({ _id: id }, { $set: { status: 'open' } });
}
