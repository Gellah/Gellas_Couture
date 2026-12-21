import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env.js';
import { Order, Payment } from '../models/index.js';
import { ApiError } from '../utils/errors.js';
import { recalcPayments } from './orders.js';
import { notifyAdmins, notifyCustomer } from './notify.js';

export const enabled = () => Boolean(env.paystack.secretKey);

async function call(path, options = {}) {
  if (!enabled()) throw new ApiError(503, 'Online payment is not set up yet. Please pay the atelier directly');
  let res;
  try {
    res = await fetch(env.paystack.baseUrl + path, {
      ...options, signal: AbortSignal.timeout(15000),
      headers: { Authorization: `Bearer ${env.paystack.secretKey}`, 'Content-Type': 'application/json' },
    });
  } catch { throw new ApiError(502, 'Could not reach Paystack. Please try again in a moment'); }
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.status === false) {
    console.error('Paystack error:', res.status, body.message);
    throw new ApiError(502, 'Paystack could not process this request. Please try again');
  }
  return body.data;
}

export const initializeTransaction = ({ email, amount, reference, callbackUrl, metadata }) =>
  call('/transaction/initialize', { method: 'POST', body: JSON.stringify({ email, amount: Math.round(amount * 100), currency: 'NGN', reference, callback_url: callbackUrl, metadata }) });
export const fetchTransaction = (reference) => call(`/transaction/verify/${encodeURIComponent(reference)}`);

// Paystack signs every webhook body with HMAC-SHA512 using your secret key.
export function validSignature(rawBody, signature) {
  if (!enabled() || !rawBody || !signature) return false;
  const expected = createHmac('sha512', env.paystack.secretKey).update(rawBody).digest();
  const given = Buffer.from(String(signature), 'hex');
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * Turns a pending online payment into a verified one, using Paystack's own report of the transaction.
 * Safe to call many times (webhook + customer return + retries): only one call can flip pending -> verified.
 */
export async function settle(reference, tx) {
  const payment = await Payment.findOne({ providerRef: reference });
  if (!payment) return { payment: null, outcome: 'unknown' };
  if (payment.status !== 'pending') return { payment, outcome: payment.status };
  if (tx.status === 'failed') {
    const p = await Payment.findOneAndUpdate({ _id: payment._id, status: 'pending' }, { status: 'rejected', providerData: { reason: tx.gateway_response || 'failed' } }, { returnDocument: 'after' });
    return { payment: p || payment, outcome: 'failed' };
  }
  if (tx.status !== 'success') return { payment, outcome: 'pending' };
  // Never trust a "success" for the wrong amount or currency.
  if (tx.currency !== 'NGN' || Number(tx.amount) !== Math.round(payment.amount * 100)) {
    await Payment.updateOne({ _id: payment._id }, { providerData: { mismatch: true, paidAmount: tx.amount, currency: tx.currency } });
    await notifyAdmins('payments', { type: 'payment_update', title: 'Online payment needs review', message: `Paystack reported ${tx.currency} ${(tx.amount / 100).toFixed(2)} for reference ${reference}, which does not match the ${payment.amount} we expected. It was NOT counted.`, link: '/admin/payments' });
    return { payment, outcome: 'mismatch' };
  }
  const done = await Payment.findOneAndUpdate({ _id: payment._id, status: 'pending' },
    { status: 'verified', verifiedAt: new Date(), paidAt: tx.paid_at ? new Date(tx.paid_at) : new Date(), providerData: { channel: tx.channel, gatewayResponse: tx.gateway_response } }, { returnDocument: 'after' });
  if (!done) return { payment: await Payment.findById(payment._id), outcome: 'verified' }; // someone else settled it first
  const order = await recalcPayments(await Order.findById(done.order));
  await notifyCustomer(done.customer, { type: 'payment_update', title: 'Payment received', message: `Thank you. We received your payment of ₦${done.amount.toLocaleString('en-NG')} for ${order.orderNumber}.`, link: `/dashboard/orders/${order._id}` });
  await notifyAdmins('payments', { type: 'payment_update', title: 'Online payment received', message: `₦${done.amount.toLocaleString('en-NG')} paid online for ${order.orderNumber}.`, link: '/admin/payments' });
  return { payment: done, order, outcome: 'verified' };
}
