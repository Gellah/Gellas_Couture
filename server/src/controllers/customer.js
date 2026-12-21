import { User, CustomerProfile, Measurement, MeasurementHistory, Order, ProductionUpdate, Payment, Appointment, Notification } from '../models/index.js';
import { notFound, conflict, bad, listPage } from '../utils/errors.js';
import { saveImages, removeImages } from '../services/storage.js';
import { notifyAdmins, notifyCustomer } from '../services/notify.js';
import { saveMeasurements } from '../services/measurements.js';
import { measurementSnapshot } from '../services/orders.js';
import { nextNumber } from '../models/index.js';
import { bookSlot, releaseSlot } from '../services/appointments.js';

export async function dashboard(req, res) {
  const c = req.customer._id;
  const [orders, measurement, appointments, unread] = await Promise.all([
    Order.find({ customer: c }).sort({ createdAt: -1 }),
    Measurement.findOne({ customer: c }),
    Appointment.find({ customer: c, status: { $in: ['pending', 'approved'] }, start: { $gte: new Date() } }).sort({ start: 1 }),
    Notification.countDocuments({ user: req.user._id, read: false }),
  ]);
  const live = orders.filter((o) => o.status !== 'cancelled');
  res.json({ success: true, profile: req.customer, measurement, upcomingAppointments: appointments, unreadNotifications: unread,
    activeOrders: orders.filter((o) => ['active', 'on_hold'].includes(o.status)),
    previousOrders: orders.filter((o) => ['completed', 'cancelled'].includes(o.status)),
    outstandingBalance: live.reduce((s, o) => s + Math.max(0, o.totalCost - o.amountPaid), 0) });
}

export const getProfile = (req, res) => res.json({ success: true, profile: req.customer });
export async function updateProfile(req, res) {
  const d = req.body;
  if (d.email && d.email !== req.customer.email && (await User.exists({ email: d.email }))) throw conflict('That email is already in use');
  req.customer.set(d);
  await req.customer.save();
  await User.updateOne({ _id: req.user._id }, { name: req.customer.fullName, email: req.customer.email });
  res.json({ success: true, profile: req.customer });
}

export async function getMeasurements(req, res) {
  res.json({ success: true, measurement: await Measurement.findOne({ customer: req.customer._id }) });
}
export async function putMeasurements(req, res) {
  const measurement = await saveMeasurements(req.customer, req.body, req.user);
  await notifyAdmins('measurements', { type: 'measurement_update', title: 'Measurements updated', message: `${req.customer.fullName} updated their measurements.`, link: `/admin/customers/${req.customer._id}` });
  res.json({ success: true, measurement });
}
export async function measurementHistory(req, res) {
  res.json({ success: true, ...(await listPage(MeasurementHistory, { customer: req.customer._id }, req.query)) });
}

export async function listOrders(req, res) {
  const filter = { customer: req.customer._id };
  if (req.query.status) filter.status = String(req.query.status);
  res.json({ success: true, ...(await listPage(Order, filter, req.query)) });
}
const ownOrder = async (req) => {
  const o = await Order.findOne({ _id: req.params.id, customer: req.customer._id });
  if (!o) throw notFound('Order');
  return o;
};
export async function getOrder(req, res) {
  const order = await ownOrder(req);
  const [updates, payments] = await Promise.all([
    ProductionUpdate.find({ order: order._id, visibleToCustomer: true }).sort({ createdAt: -1 }).select('-by'),
    Payment.find({ order: order._id }).sort({ paidAt: -1 }).select('amount method type reference paidAt status'),
  ]);
  res.json({ success: true, order, updates, payments });
}
export async function createOrder(req, res) {
  const measurements = await measurementSnapshot(req.customer._id);
  if (!measurements) throw bad('Please save your measurements before placing an order');
  const images = await saveImages(req.files, 'orders');
  let order;
  try {
    order = await Order.create({ ...req.body, images, measurements, customer: req.customer._id, orderNumber: await nextNumber('GC-ORD') });
    await ProductionUpdate.create({ order: order._id, stage: order.stage, note: 'Order placed', by: req.user._id });
  } catch (e) { await removeImages(images); throw e; }
  await notifyAdmins('orders', { type: 'new_order', title: 'New clothing order', message: `${req.customer.fullName} placed ${order.orderNumber}: ${order.title}`, link: `/admin/orders/${order._id}` });
  await notifyCustomer(req.customer._id, { type: 'order_confirmation', title: 'Order received', message: `We have received your order ${order.orderNumber}.`, link: `/dashboard/orders/${order._id}` });
  res.status(201).json({ success: true, order });
}
// Design details can be changed until the atelier starts work.
export async function updateOrder(req, res) {
  const order = await ownOrder(req);
  if (order.status !== 'active' || order.stage !== 'Order Received') throw conflict('Work has already started on this order. Please contact us to change it');
  order.set(req.body);
  await order.save();
  await notifyAdmins('orders', { type: 'order_updated', title: 'Order details changed', message: `${req.customer.fullName} updated the details of ${order.orderNumber}.`, link: `/admin/orders/${order._id}` });
  res.json({ success: true, order });
}
export async function cancelOrder(req, res) {
  const order = await ownOrder(req);
  if (order.status !== 'active' || order.stage !== 'Order Received') throw conflict('Work has already started on this order. Please contact us to cancel it');
  order.status = 'cancelled';
  order.cancelReason = req.body.reason || 'Cancelled by customer';
  await order.save();
  await notifyAdmins('orders', { type: 'order_cancelled', title: 'Order cancelled', message: `${req.customer.fullName} cancelled ${order.orderNumber}.`, link: `/admin/orders/${order._id}` });
  res.json({ success: true, order });
}

export async function listPayments(req, res) {
  const c = req.customer._id;
  const [payments, orders] = await Promise.all([
    Payment.find({ customer: c }).sort({ paidAt: -1 }).select('-recordedBy -verifiedBy -providerData -note').populate('order', 'orderNumber title'),
    Order.find({ customer: c, status: { $ne: 'cancelled' } }).select('orderNumber title totalCost amountPaid paymentStatus'),
  ]);
  res.json({ success: true, payments, orders, outstandingBalance: orders.reduce((s, o) => s + Math.max(0, o.totalCost - o.amountPaid), 0) });
}


export async function listAppointments(req, res) {
  res.json({ success: true, ...(await listPage(Appointment, { customer: req.customer._id }, req.query, { sort: { start: -1 } })) });
}
const ownAppointment = async (req) => {
  const a = await Appointment.findOne({ _id: req.params.id, customer: req.customer._id });
  if (!a) throw notFound('Appointment');
  if (!['pending', 'approved'].includes(a.status)) throw conflict(`This appointment is already ${a.status}`);
  if (a.start < new Date()) throw conflict('This appointment time has already passed');
  return a;
};
export async function createAppointment(req, res) {
  const { slot: slotId, ...d } = req.body;
  const slot = await bookSlot(slotId);
  let appointment;
  try {
    appointment = await Appointment.create({ ...d, customer: req.customer._id, slot: slot._id, start: slot.start, end: slot.end });
  } catch (e) { await releaseSlot(slot._id); throw e; }
  await notifyAdmins('appointments', { type: 'appointment_request', title: 'New appointment request', message: `${req.customer.fullName} requested a ${d.type} appointment.`, link: '/admin/appointments' });
  res.status(201).json({ success: true, appointment });
}
export async function rescheduleAppointment(req, res) {
  const a = await ownAppointment(req);
  const slot = await bookSlot(req.body.slot);
  const old = a.slot;
  a.set({ slot: slot._id, start: slot.start, end: slot.end, status: 'pending' });
  try { await a.save(); } catch (e) { await releaseSlot(slot._id); throw e; }
  await releaseSlot(old);
  await notifyAdmins('appointments', { type: 'appointment_request', title: 'Appointment rescheduled', message: `${req.customer.fullName} asked to move their ${a.type} appointment.`, link: '/admin/appointments' });
  res.json({ success: true, appointment: a });
}
export async function cancelAppointment(req, res) {
  const a = await ownAppointment(req);
  a.status = 'cancelled';
  await a.save();
  await releaseSlot(a.slot);
  await notifyAdmins('appointments', { type: 'appointment_cancelled', title: 'Appointment cancelled', message: `${req.customer.fullName} cancelled their ${a.type} appointment.`, link: '/admin/appointments' });
  res.json({ success: true, appointment: a });
}
