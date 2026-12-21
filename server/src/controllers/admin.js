import { randomBytes } from 'node:crypto';
import { env } from '../config/env.js';
import * as M from '../models/index.js';
import { STAGES } from '../config/constants.js';
import { bad, notFound, conflict, escapeRegex, listPage } from '../utils/errors.js';
import { createCustomer, hashPassword, issuePasswordLink } from '../services/accounts.js';
import { saveMeasurements } from '../services/measurements.js';
import { measurementSnapshot, recalcPayments, paymentStatus } from '../services/orders.js';
import { bookSlot, releaseSlot } from '../services/appointments.js';
import { notifyAdmins, notifyCustomer } from '../services/notify.js';
import { sendPasswordLink } from '../services/mail.js';
import { audit } from '../services/audit.js';
import { saveImages, removeImages } from '../services/storage.js';

const { User, CustomerProfile, Measurement, MeasurementHistory, Order, ProductionUpdate, Payment, Appointment, AppointmentSlot, AuditLog, Notification, Showcase, Testimonial, Settings } = M;
const ok = (res, data, status = 200) => res.status(status).json({ success: true, ...data });
const isId = (s) => /^[a-f\d]{24}$/i.test(s);

// Customers can be addressed by Mongo _id or by their public ID (GC-2026-0001).
async function findCustomer(ref, select = '+adminNotes') {
  const c = await CustomerProfile.findOne(isId(ref) ? { _id: ref } : { customerId: String(ref).toUpperCase() }).select(select);
  if (!c) throw notFound('Customer');
  return c;
}
// Orders can be addressed by Mongo _id or order number (GC-ORD-2026-0001).
async function findOrder(ref) {
  const o = await Order.findOne(isId(ref) ? { _id: ref } : { orderNumber: String(ref).toUpperCase() });
  if (!o) throw notFound('Order');
  return o;
}
async function customerFilter(query, filter = {}) {
  if (query.customer) filter.customer = (await findCustomer(String(query.customer)))._id;
  return filter;
}
const byId = async (Model, id, label) => {
  const d = await Model.findById(id);
  if (!d) throw notFound(label);
  return d;
};
const diff = (doc, data) => Object.fromEntries(Object.entries(data)
  .map(([k, to]) => [k, { from: doc.get(k) ?? null, to }])
  .filter(([, v]) => JSON.stringify(v.from) !== JSON.stringify(v.to)));
const cust = { path: 'customer', select: 'fullName customerId phone email' };

/* ---------- dashboard ---------- */
export async function stats(req, res) {
  const has = (p) => req.user.isSuperAdmin || req.user.permissions.includes(p);
  const since = new Date(Date.now() - 30 * 864e5);
  const out = { cards: {} };
  if (has('customers')) {
    [out.cards.totalCustomers, out.cards.newRegistrations, out.recentCustomers] = await Promise.all([
      CustomerProfile.countDocuments(), CustomerProfile.countDocuments({ createdAt: { $gte: since } }),
      CustomerProfile.find().sort({ createdAt: -1 }).limit(5)]);
  }
  if (has('orders')) {
    const orders = await Order.find().select('status stage');
    const count = (f) => orders.filter(f).length;
    const inProd = (o) => o.status === 'active' && STAGES.indexOf(o.stage) >= 3 && STAGES.indexOf(o.stage) <= 7;
    out.cards.activeOrders = count((o) => ['active', 'on_hold'].includes(o.status));
    out.cards.ordersInProduction = count(inProd);
    out.cards.completedOrders = count((o) => o.status === 'completed');
    out.orderStatus = M.Order.schema.path('status').enumValues.map((s) => ({ name: s, count: count((o) => o.status === s) }));
    out.production = STAGES.map((s) => ({ name: s, count: count((o) => o.stage === s && ['active', 'on_hold'].includes(o.status)) }));
    out.recentOrders = await Order.find().sort({ createdAt: -1 }).limit(5).populate(cust);
  }
  if (has('payments')) {
    const [orders, verified, awaiting] = await Promise.all([
      Order.find({ status: { $ne: 'cancelled' } }).select('totalCost amountPaid'),
      Payment.find({ status: 'verified' }).select('amount'),
      Payment.countDocuments({ status: 'pending', provider: 'manual' })]);
    out.cards.pendingPayments = orders.reduce((s, o) => s + Math.max(0, o.totalCost - o.amountPaid), 0);
    out.cards.totalPayments = verified.reduce((s, p) => s + p.amount, 0);
    out.cards.paymentsAwaitingVerification = awaiting;
  }
  if (has('appointments')) {
    out.cards.upcomingAppointments = await Appointment.countDocuments({ status: { $in: ['pending', 'approved'] }, start: { $gte: new Date() } });
  }
  ok(res, out);
}

/* ---------- customers ---------- */
export async function listCustomers(req, res) {
  const filter = {};
  const { search, category, status } = req.query;
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = ['fullName', 'customerId', 'email', 'phone'].map((f) => ({ [f]: rx }));
  }
  if (category) filter.category = String(category);
  if (status === 'active' || status === 'inactive') filter.isActive = status === 'active';
  ok(res, await listPage(CustomerProfile, filter, req.query));
}
export async function getCustomer(req, res) { ok(res, { customer: await findCustomer(req.params.id) }); }
export async function createCustomerManual(req, res) {
  const { user, profile } = await createCustomer(req.body, randomBytes(32).toString('hex'));
  const { link } = await issuePasswordLink(user, 7 * 24 * 60);
  sendPasswordLink(user.email, link).catch((e) => console.error('Mail failed:', e.message));
  await audit(req, 'customer.create', 'Customer', profile._id, `Registered ${profile.fullName} (${profile.customerId})`);
  ok(res, { customer: profile, passwordSetupLink: link }, 201);
}
export async function updateCustomer(req, res) {
  const c = await findCustomer(req.params.id);
  const d = req.body;
  if (d.email && d.email !== c.email && (await User.exists({ email: d.email }))) throw conflict('That email is already in use');
  const changes = diff(c, d);
  c.set(d);
  await c.save();
  await User.updateOne({ _id: c.user }, { name: c.fullName, email: c.email });
  await audit(req, 'customer.update', 'Customer', c._id, `Edited ${c.fullName} (${c.customerId})`, changes);
  ok(res, { customer: c });
}
export async function setCustomerStatus(req, res) {
  const c = await findCustomer(req.params.id);
  c.isActive = req.body.isActive;
  await c.save();
  await User.updateOne({ _id: c.user }, { $set: { isActive: c.isActive }, $inc: { tokenVersion: 1 } });
  await audit(req, c.isActive ? 'customer.reactivate' : 'customer.deactivate', 'Customer', c._id, `${c.isActive ? 'Reactivated' : 'Deactivated'} ${c.fullName} (${c.customerId})`);
  ok(res, { customer: c });
}
export async function customerResetLink(req, res) {
  const c = await findCustomer(req.params.id);
  const { link } = await issuePasswordLink({ _id: c.user }, 24 * 60);
  await audit(req, 'customer.reset_link', 'Customer', c._id, `Created a password link for ${c.fullName}`);
  ok(res, { passwordSetupLink: link, expiresInHours: 24 });
}
export async function deleteCustomer(req, res) {
  const c = await findCustomer(req.params.id);
  // Data-retention rule: customers with order or payment history are business records and are kept.
  const [orders, payments] = await Promise.all([Order.countDocuments({ customer: c._id }), Payment.countDocuments({ customer: c._id })]);
  if (orders || payments) throw conflict(`This customer has ${orders} order(s) and ${payments} payment record(s), which must be retained. Deactivate the account instead`);
  const appts = await Appointment.find({ customer: c._id, status: { $in: ['pending', 'approved'] } });
  for (const a of appts) await releaseSlot(a.slot);
  await Promise.all([
    ...[Measurement, MeasurementHistory, Appointment].map((X) => X.deleteMany({ customer: c._id })),
    Notification.deleteMany({ user: c.user }), User.deleteOne({ _id: c.user }),
  ]);
  await c.deleteOne();
  await audit(req, 'customer.delete', 'Customer', c._id, `Deleted ${c.fullName} (${c.customerId})`);
  ok(res, { message: 'Customer deleted' });
}

/* ---------- measurements ---------- */
export async function listMeasurements(req, res) {
  const filter = {};
  if (['true', 'false'].includes(req.query.verified)) filter.verified = req.query.verified === 'true';
  if (req.query.category) filter.category = String(req.query.category);
  ok(res, await listPage(Measurement, filter, req.query, { sort: { updatedAt: -1 }, populate: cust }));
}
export async function getMeasurements(req, res) {
  const c = await findCustomer(req.params.id);
  ok(res, { measurement: await Measurement.findOne({ customer: c._id }) });
}
export async function putMeasurements(req, res) {
  const c = await findCustomer(req.params.id);
  const measurement = await saveMeasurements(c, req.body, req.user);
  await audit(req, 'measurement.update', 'Customer', c._id, `Updated measurements for ${c.fullName}`, req.body);
  await notifyCustomer(c._id, { type: 'measurement_update', title: 'Measurements updated', message: 'Our team has updated your measurements.', link: '/dashboard/measurements' });
  ok(res, { measurement });
}
export async function measurementHistory(req, res) {
  const c = await findCustomer(req.params.id);
  ok(res, await listPage(MeasurementHistory, { customer: c._id }, req.query, { populate: { path: 'updatedBy', select: 'name' } }));
}
export async function verifyMeasurements(req, res) {
  const c = await findCustomer(req.params.id);
  const now = new Date();
  const measurement = await Measurement.findOneAndUpdate({ customer: c._id }, { verified: true, verifiedAt: now, verifiedBy: req.user._id }, { returnDocument: 'after' });
  if (!measurement) throw notFound('Measurements');
  await MeasurementHistory.updateOne({ _id: measurement.currentVersion }, { verified: true, verifiedAt: now });
  await audit(req, 'measurement.verify', 'Customer', c._id, `Verified measurements for ${c.fullName}`);
  await notifyCustomer(c._id, { type: 'measurement_confirmation', title: 'Measurements confirmed', message: 'Your measurements have been checked and confirmed.', link: '/dashboard/measurements' });
  ok(res, { measurement });
}

/* ---------- orders ---------- */
export async function listOrders(req, res) {
  const filter = await customerFilter(req.query);
  const { status, stage, paymentStatus: ps, search } = req.query;
  if (status) filter.status = String(status);
  if (stage) filter.stage = String(stage);
  if (ps) filter.paymentStatus = String(ps);
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    const ids = (await CustomerProfile.find({ $or: [{ fullName: rx }, { customerId: rx }] }).select('_id')).map((c) => c._id);
    filter.$or = [{ orderNumber: rx }, { title: rx }, { customer: { $in: ids } }];
  }
  ok(res, await listPage(Order, filter, req.query, { populate: cust }));
}
export async function getOrder(req, res) {
  const order = await findOrder(req.params.id);
  await order.populate(cust);
  const [updates, payments] = await Promise.all([
    ProductionUpdate.find({ order: order._id }).sort({ createdAt: -1 }).populate('by', 'name'),
    Payment.find({ order: order._id }).sort({ paidAt: -1 }),
  ]);
  ok(res, { order, updates, payments });
}
export async function createOrder(req, res) {
  const { customer, ...d } = req.body;
  const c = await findCustomer(customer);
  const images = await saveImages(req.files, 'orders');
  let order;
  try {
    order = await Order.create({ ...d, images, customer: c._id, measurements: await measurementSnapshot(c._id), paymentStatus: paymentStatus(d.totalCost, 0), orderNumber: await M.nextNumber('GC-ORD') });
    await ProductionUpdate.create({ order: order._id, stage: order.stage, note: 'Order created', by: req.user._id });
  } catch (e) { await removeImages(images); throw e; }
  await audit(req, 'order.create', 'Order', order._id, `Created ${order.orderNumber} for ${c.fullName}`);
  await notifyCustomer(c._id, { type: 'order_confirmation', title: 'Order created', message: `Order ${order.orderNumber} (${order.title}) has been created for you.`, link: `/dashboard/orders/${order._id}` });
  ok(res, { order }, 201);
}
export async function updateOrder(req, res) {
  const order = await findOrder(req.params.id);
  if (order.status === 'cancelled') throw conflict('A cancelled order cannot be edited');
  const { refreshMeasurements, ...d } = req.body;
  if (d.totalCost !== undefined && d.totalCost + 0.001 < order.amountPaid) throw bad(`Total cost cannot be less than the ${order.amountPaid} already paid`);
  const changes = diff(order, d);
  order.set(d);
  if (refreshMeasurements) order.measurements = await measurementSnapshot(order.customer);
  await recalcPayments(order);
  await audit(req, 'order.update', 'Order', order._id, `Edited ${order.orderNumber}`, changes);
  if (changes.estimatedCompletion) await notifyCustomer(order.customer, { type: 'completion_date', title: 'Estimated completion date changed', message: `${order.orderNumber} is now expected by ${order.estimatedCompletion.toDateString()}.`, link: `/dashboard/orders/${order._id}` });
  ok(res, { order });
}
export async function cancelOrder(req, res) {
  const order = await findOrder(req.params.id);
  if (order.status === 'cancelled') throw conflict('This order is already cancelled');
  if (order.stage === 'Delivered') throw conflict('A delivered order cannot be cancelled');
  order.status = 'cancelled';
  order.cancelReason = req.body.reason;
  await order.save();
  await audit(req, 'order.cancel', 'Order', order._id, `Cancelled ${order.orderNumber}`, { reason: req.body.reason });
  await notifyCustomer(order.customer, { type: 'order_cancelled', title: 'Order cancelled', message: `Order ${order.orderNumber} has been cancelled.${req.body.reason ? ' ' + req.body.reason : ''}`, link: `/dashboard/orders/${order._id}` });
  ok(res, { order });
}

/* ---------- production ---------- */
export async function listProduction(req, res) {
  const order = await findOrder(req.params.id);
  ok(res, { stage: order.stage, stages: STAGES, updates: await ProductionUpdate.find({ order: order._id }).sort({ createdAt: -1 }).populate('by', 'name') });
}
export async function addProduction(req, res) {
  const order = await findOrder(req.params.id);
  if (order.status === 'cancelled') throw conflict('This order has been cancelled');
  const { notifyCustomer: shouldNotify, ...d } = req.body;
  const from = order.stage;
  const oldDate = order.estimatedCompletion?.getTime();
  order.stage = d.stage;
  if (d.estimatedCompletion) order.estimatedCompletion = d.estimatedCompletion;
  if (d.stage === 'Delivered') { order.status = 'completed'; order.set('delivery.deliveredAt', new Date()); }
  else if (order.status === 'completed') { order.status = 'active'; order.set('delivery.deliveredAt', undefined); }
  await order.save();
  const update = await ProductionUpdate.create({ ...d, order: order._id, by: req.user._id });
  await audit(req, 'production.update', 'Order', order._id, `${order.orderNumber}: ${from} → ${d.stage}`);
  if (shouldNotify && d.visibleToCustomer) {
    const special = {
      'Measurement Confirmed': ['measurement_confirmation', 'Measurements confirmed'], 'Design Approved': ['design_approval', 'Design approved'],
      'Ready for Collection': ['ready_for_collection', 'Your order is ready for collection'], Delivered: ['delivery_confirmation', 'Your order has been delivered'],
    }[d.stage];
    const [type, title] = from !== d.stage && special ? special : ['production_update', from !== d.stage ? `Now in: ${d.stage}` : 'Production update'];
    await notifyCustomer(order.customer, { type, title, message: [`${order.orderNumber} (${order.title}): ${d.stage}.`, d.note, d.delay && `Delay: ${d.delay}`].filter(Boolean).join(' '), link: `/dashboard/orders/${order._id}` });
  }
  if (d.estimatedCompletion && d.estimatedCompletion.getTime() !== oldDate) {
    await notifyCustomer(order.customer, { type: 'completion_date', title: 'Estimated completion date changed', message: `${order.orderNumber} is now expected by ${d.estimatedCompletion.toDateString()}.`, link: `/dashboard/orders/${order._id}` });
  }
  ok(res, { order, update }, 201);
}

/* ---------- payments ---------- */
export async function listPayments(req, res) {
  const filter = await customerFilter(req.query);
  if (req.query.status) filter.status = String(req.query.status);
  if (req.query.method) filter.method = String(req.query.method);
  ok(res, await listPage(Payment, filter, req.query, { sort: { paidAt: -1 }, populate: [cust, { path: 'order', select: 'orderNumber title totalCost amountPaid' }] }));
}
export async function outstanding(req, res) {
  const orders = await Order.find({ status: { $ne: 'cancelled' }, paymentStatus: { $in: ['unpaid', 'partial'] } }).sort({ createdAt: -1 }).populate(cust);
  ok(res, { items: orders, total: orders.reduce((s, o) => s + (o.totalCost - o.amountPaid), 0) });
}
export async function createPayment(req, res) {
  const { order: ref, ...d } = req.body;
  const order = await findOrder(ref);
  if (order.status === 'cancelled') throw conflict('Payments cannot be recorded against a cancelled order');
  if (!order.totalCost) throw bad('Set the total cost of this order before recording a payment');
  // Always created as pending. A separate, explicit verify step is what counts it.
  const payment = await Payment.create({ ...d, order: order._id, customer: order.customer, status: 'pending', recordedBy: req.user._id });
  await audit(req, 'payment.record', 'Payment', payment._id, `Recorded ${d.amount} (${d.type}) on ${order.orderNumber}`);
  await notifyAdmins('payments', { type: 'payment_update', title: 'Payment awaiting verification', message: `${d.amount} recorded on ${order.orderNumber}.`, link: '/admin/payments' });
  ok(res, { payment }, 201);
}
export async function verifyPayment(req, res) {
  const existing = await byId(Payment, req.params.id, 'Payment');
  if (existing.provider !== 'manual') throw conflict('Online payments are confirmed automatically by Paystack and cannot be verified by hand');
  if (existing.status !== 'pending') throw conflict(`This payment is already ${existing.status}`);
  const order = await recalcPayments(await findOrder(String(existing.order)));
  if (order.status === 'cancelled') throw conflict('This order has been cancelled');
  if (order.amountPaid + existing.amount > order.totalCost + 0.001) throw bad(`This payment exceeds the outstanding balance of ${order.totalCost - order.amountPaid}`);
  const payment = await Payment.findOneAndUpdate({ _id: existing._id, status: 'pending' }, { status: 'verified', verifiedBy: req.user._id, verifiedAt: new Date() }, { returnDocument: 'after' });
  if (!payment) throw conflict('This payment has already been processed');
  await recalcPayments(order);
  await audit(req, 'payment.verify', 'Payment', payment._id, `Verified ${payment.amount} on ${order.orderNumber}`);
  await notifyCustomer(order.customer, { type: 'payment_update', title: 'Payment confirmed', message: `We have confirmed your payment of ${payment.amount} for ${order.orderNumber}.`, link: '/dashboard/payments' });
  ok(res, { payment, order });
}
export async function rejectPayment(req, res) {
  const payment = await Payment.findOneAndUpdate({ _id: req.params.id, status: { $in: ['pending', 'verified'] } }, { status: 'rejected' }, { returnDocument: 'after' });
  if (!payment) throw conflict('Payment not found or already rejected');
  const order = await recalcPayments(await findOrder(String(payment.order)));
  await audit(req, 'payment.reject', 'Payment', payment._id, `Rejected/voided ${payment.amount} on ${order.orderNumber}`);
  await notifyCustomer(order.customer, { type: 'payment_update', title: 'Payment not confirmed', message: `A payment of ${payment.amount} for ${order.orderNumber} could not be confirmed. Please contact us.`, link: '/dashboard/payments' });
  ok(res, { payment, order });
}

/* ---------- appointments ---------- */
export async function listSlots(_req, res) {
  ok(res, { items: await AppointmentSlot.find({ start: { $gte: new Date() } }).sort({ start: 1 }) });
}
export async function openSlots(_req, res) {
  ok(res, { items: await AppointmentSlot.find({ start: { $gt: new Date() }, status: 'open' }).sort({ start: 1 }).select('start end') });
}
export async function createSlot(req, res) {
  const { start, durationMinutes } = req.body;
  if (start <= new Date()) throw bad('A slot must start in the future');
  const end = new Date(start.getTime() + durationMinutes * 60000);
  if (await AppointmentSlot.exists({ start: { $lt: end }, end: { $gt: start } })) throw conflict('This overlaps with an existing time slot');
  const slot = await AppointmentSlot.create({ start, end });
  await audit(req, 'slot.create', 'AppointmentSlot', slot._id, `Opened slot ${start.toISOString()}`);
  ok(res, { slot }, 201);
}
export async function deleteSlot(req, res) {
  const slot = await AppointmentSlot.findOneAndDelete({ _id: req.params.id, status: 'open' });
  if (!slot) throw conflict('Slot not found, or it is booked. Cancel the appointment first');
  await audit(req, 'slot.delete', 'AppointmentSlot', slot._id, `Removed slot ${slot.start.toISOString()}`);
  ok(res, { message: 'Slot deleted' });
}
export async function listAppointments(req, res) {
  const filter = await customerFilter(req.query);
  if (req.query.status) filter.status = String(req.query.status);
  ok(res, await listPage(Appointment, filter, req.query, { sort: { start: -1 }, populate: cust }));
}
const NEXT = { pending: ['approved', 'rejected', 'cancelled'], approved: ['completed', 'cancelled'] };
export async function setAppointmentStatus(req, res) {
  const a = await byId(Appointment, req.params.id, 'Appointment');
  const { status } = req.body;
  if (!NEXT[a.status]?.includes(status)) throw conflict(`An appointment that is ${a.status} cannot be changed to ${status}`);
  a.set(req.body);
  await a.save();
  if (['rejected', 'cancelled'].includes(status)) await releaseSlot(a.slot);
  await audit(req, `appointment.${status}`, 'Appointment', a._id, `Marked ${a.type} appointment as ${status}`);
  await notifyCustomer(a.customer, { type: status === 'approved' ? 'appointment_confirmation' : 'appointment_update', title: status === 'approved' ? 'Appointment confirmed' : `Appointment ${status}`, message: `Your ${a.type} appointment has been ${status === 'approved' ? 'confirmed' : status}.`, link: '/dashboard/appointments' });
  ok(res, { appointment: a });
}
export async function rescheduleAppointment(req, res) {
  const a = await byId(Appointment, req.params.id, 'Appointment');
  if (!NEXT[a.status]) throw conflict(`An appointment that is ${a.status} cannot be rescheduled`);
  const slot = await bookSlot(req.body.slot);
  const old = a.slot;
  a.set({ slot: slot._id, start: slot.start, end: slot.end });
  try { await a.save(); } catch (e) { await releaseSlot(slot._id); throw e; }
  await releaseSlot(old);
  await audit(req, 'appointment.reschedule', 'Appointment', a._id, `Rescheduled ${a.type} appointment`);
  await notifyCustomer(a.customer, { type: 'appointment_update', title: 'Appointment rescheduled', message: `Your ${a.type} appointment has been moved. Check your dashboard for the new time.`, link: '/dashboard/appointments' });
  ok(res, { appointment: a });
}
export async function setAppointmentNotes(req, res) {
  const a = await Appointment.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after' });
  if (!a) throw notFound('Appointment');
  ok(res, { appointment: a });
}

/* ---------- notifications ---------- */
export async function sendNotification(req, res) {
  const c = await findCustomer(req.body.customer);
  const notification = await Notification.create({ user: c.user, type: 'message', title: req.body.title, message: req.body.message });
  await audit(req, 'notification.send', 'Customer', c._id, `Sent "${req.body.title}" to ${c.fullName}`);
  ok(res, { notification }, 201);
}

/* ---------- staff + audit ---------- */
export async function listStaff(_req, res) {
  ok(res, { items: await User.find({ role: 'admin' }).sort({ createdAt: 1 }) });
}
export async function createStaff(req, res) {
  if (await User.exists({ email: req.body.email })) throw conflict('An account with that email already exists');
  const staff = await User.create({ ...req.body, password: await hashPassword(req.body.password), role: 'admin' });
  await audit(req, 'staff.create', 'User', staff._id, `Added staff member ${staff.name}`);
  ok(res, { staff }, 201);
}
export async function updateStaff(req, res) {
  const s = await User.findOne({ _id: req.params.id, role: 'admin' }).select('+tokenVersion');
  if (!s) throw notFound('Staff member');
  if (s.isSuperAdmin) throw conflict('The owner account cannot be changed here');
  const changes = diff(s, req.body);
  s.set(req.body);
  if (req.body.isActive === false) s.tokenVersion += 1;
  await s.save();
  await audit(req, 'staff.update', 'User', s._id, `Edited staff member ${s.name}`, changes);
  ok(res, { staff: s });
}
export async function deleteStaff(req, res) {
  const s = await User.findOneAndDelete({ _id: req.params.id, role: 'admin', isSuperAdmin: { $ne: true } });
  if (!s) throw notFound('Staff member');
  await Notification.deleteMany({ user: s._id });
  await audit(req, 'staff.delete', 'User', s._id, `Removed staff member ${s.name}`);
  ok(res, { message: 'Staff member removed' });
}
export async function listAudit(req, res) {
  const filter = {};
  if (req.query.entityId) filter.entityId = String(req.query.entityId);
  ok(res, await listPage(AuditLog, filter, req.query));
}

/* ---------- website content ---------- */
export async function listShowcase(_req, res) { ok(res, { items: await Showcase.find().sort({ createdAt: -1 }) }); }
export async function createShowcase(req, res) {
  if (!req.files?.length) throw bad('Please attach at least one photo');
  const images = await saveImages(req.files, 'showcase');
  let items;
  try { items = await Showcase.insertMany(images.map((image) => ({ ...req.body, image }))); }
  catch (e) { await removeImages(images); throw e; }
  await audit(req, 'showcase.create', 'Showcase', items[0]._id, `Added ${items.length} photo(s) to the gallery: "${items[0].title}"`);
  ok(res, { items, item: items[0] }, 201);
}
export async function updateShowcase(req, res) {
  const item = await Showcase.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after' });
  if (!item) throw notFound('Gallery item');
  await audit(req, 'showcase.update', 'Showcase', item._id, `Edited gallery item "${item.title}"`);
  ok(res, { item });
}
export async function deleteShowcase(req, res) {
  const item = await Showcase.findByIdAndDelete(req.params.id);
  if (!item) throw notFound('Gallery item');
  await removeImages([item.image]);
  await audit(req, 'showcase.delete', 'Showcase', item._id, `Deleted gallery item "${item.title}"`);
  ok(res, { message: 'Gallery item deleted' });
}
export async function listTestimonials(_req, res) { ok(res, { items: await Testimonial.find().sort({ createdAt: -1 }) }); }
export async function createTestimonial(req, res) {
  const item = await Testimonial.create(req.body);
  await audit(req, 'testimonial.create', 'Testimonial', item._id, `Added testimonial from ${item.name}`);
  ok(res, { item }, 201);
}
export async function updateTestimonial(req, res) {
  const item = await Testimonial.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after' });
  if (!item) throw notFound('Testimonial');
  await audit(req, 'testimonial.update', 'Testimonial', item._id, `Edited testimonial from ${item.name}`);
  ok(res, { item });
}
export async function deleteTestimonial(req, res) {
  const item = await Testimonial.findByIdAndDelete(req.params.id);
  if (!item) throw notFound('Testimonial');
  await audit(req, 'testimonial.delete', 'Testimonial', item._id, `Deleted testimonial from ${item.name}`);
  ok(res, { message: 'Testimonial deleted' });
}
export async function updateSettings(req, res) {
  const settings = await Settings.findOneAndUpdate({ key: 'site' }, { $set: req.body }, { returnDocument: 'after', upsert: true });
  await audit(req, 'settings.update', 'Settings', settings._id, 'Updated website details', req.body);
  ok(res, { settings });
}
