import { Payment, Measurement, MeasurementHistory } from '../models/index.js';

export function paymentStatus(total, paid) {
  if (!total) return 'unpriced';
  if (paid <= 0) return 'unpaid';
  return paid + 0.001 >= total ? 'paid' : 'partial';
}

export async function recalcPayments(order) {
  const rows = await Payment.find({ order: order._id, status: 'verified' }).select('amount');
  order.amountPaid = Math.round(rows.reduce((s, p) => s + p.amount, 0) * 100) / 100;
  order.paymentStatus = paymentStatus(order.totalCost, order.amountPaid);
  await order.save();
  return order;
}

// New orders get the latest *verified* measurements if there are any, otherwise the current unverified ones.
export async function measurementSnapshot(customerId) {
  const verified = (await MeasurementHistory.find({ customer: customerId, verified: true }).sort({ verifiedAt: -1 }).limit(1))[0];
  const src = verified || (await Measurement.findOne({ customer: customerId }));
  if (!src) return null;
  return { category: src.category, unit: src.unit, values: src.values, other: src.other, takenAt: src.takenAt, verified: Boolean(verified) };
}
