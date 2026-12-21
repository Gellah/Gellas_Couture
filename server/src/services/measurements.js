import { Measurement, MeasurementHistory } from '../models/index.js';

// Appends a new history record, then points the customer's "current" measurements at it. History is never rewritten.
export async function saveMeasurements(customer, data, user) {
  const snapshot = { category: data.category, unit: data.unit, values: data.values, other: data.other || '', takenAt: data.takenAt || new Date() };
  const version = await MeasurementHistory.create({ ...snapshot, customer: customer._id, updatedBy: user._id, updatedByRole: user.role });
  return Measurement.findOneAndUpdate(
    { customer: customer._id },
    { $set: { ...snapshot, verified: false, currentVersion: version._id }, $unset: { verifiedAt: 1, verifiedBy: 1 } },
    { returnDocument: 'after', upsert: true });
}
