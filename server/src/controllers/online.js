import { randomBytes } from 'node:crypto';
import { env } from '../config/env.js';
import { Order, Payment } from '../models/index.js';
import { bad, conflict, notFound } from '../utils/errors.js';
import * as paystack from '../services/paystack.js';

// Customer taps "Pay now": we record a pending payment, then hand back Paystack's checkout link.
export async function initialize(req, res) {
  if (!paystack.enabled()) return res.status(503).json({ success: false, message: 'Online payment is not set up yet. Please pay the atelier directly' });
  const order = await Order.findOne({ _id: req.params.id, customer: req.customer._id });
  if (!order) throw notFound('Order');
  if (order.status === 'cancelled') throw conflict('This order has been cancelled');
  if (!order.totalCost) throw bad('The atelier has not set a price for this order yet');
  const outstanding = Math.round((order.totalCost - order.amountPaid) * 100) / 100;
  if (outstanding <= 0) throw conflict('This order is already fully paid');
  const { amount } = req.body;
  if (amount > outstanding) throw bad(`The most you can pay on this order is ₦${outstanding.toLocaleString('en-NG')}`);

  const reference = `GC-PAY-${randomBytes(9).toString('hex')}`;
  const type = amount >= outstanding ? (order.amountPaid > 0 ? 'balance' : 'full') : order.amountPaid > 0 ? 'instalment' : 'deposit';
  const payment = await Payment.create({ order: order._id, customer: req.customer._id, amount, method: 'online', type, reference, providerRef: reference, provider: 'paystack', status: 'pending', paidAt: new Date() });
  try {
    const tx = await paystack.initializeTransaction({
      email: req.customer.email, amount, reference,
      callbackUrl: `${env.clientUrl}/dashboard/payments`,
      metadata: { orderNumber: order.orderNumber, customerId: req.customer.customerId },
    });
    res.json({ success: true, authorizationUrl: tx.authorization_url, reference, payment });
  } catch (e) {
    await Payment.deleteOne({ _id: payment._id }); // never leave a pending record for a checkout that was never created
    throw e;
  }
}

// Customer comes back from Paystack (or taps "Check status"): ask Paystack directly what happened.
export async function verify(req, res) {
  const reference = String(req.query.reference || '');
  const payment = await Payment.findOne({ providerRef: reference, customer: req.customer._id });
  if (!payment) throw notFound('Payment');
  if (payment.status !== 'pending') return res.json({ success: true, outcome: payment.status, payment });
  const tx = await paystack.fetchTransaction(reference);
  const result = await paystack.settle(reference, tx);
  res.json({ success: true, outcome: result.outcome, payment: result.payment });
}

// Paystack tells us directly, with a signature only your secret key can produce.
export async function webhook(req, res) {
  if (!paystack.enabled()) return res.status(503).json({ success: false, message: 'Paystack is not configured' });
  if (!paystack.validSignature(req.rawBody, req.headers['x-paystack-signature']))
    return res.status(401).json({ success: false, message: 'Invalid signature' });
  const { event, data } = req.body || {};
  let outcome = 'ignored';
  if (event === 'charge.success' && data?.reference) outcome = (await paystack.settle(data.reference, data)).outcome;
  res.json({ success: true, outcome }); // always 200 for valid signatures so Paystack stops retrying
}
