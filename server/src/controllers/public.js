import { Order, CustomerProfile, ProductionUpdate, Showcase, Testimonial, Settings } from '../models/index.js';
import { STAGES } from '../config/constants.js';
import { notFound, listPage } from '../utils/errors.js';

export const health = (_req, res) => res.json({ success: true, status: 'ok', time: new Date() });
export async function showcase(req, res) {
  const filter = { published: true };
  if (req.query.category) filter.category = String(req.query.category);
  const [page, all] = await Promise.all([listPage(Showcase, filter, req.query), Showcase.find({ published: true }).select('category')]);
  res.json({ success: true, ...page, categories: [...new Set(all.map((x) => x.category).filter(Boolean))].sort() });
}
export async function testimonials(_req, res) {
  res.json({ success: true, items: await Testimonial.find({ published: true }).sort({ createdAt: -1 }).limit(12) });
}
export async function settings(_req, res) {
  res.json({ success: true, settings: (await Settings.findOne({ key: 'site' })) || {} });
}

const digits = (s) => String(s).replace(/\D/g, '').slice(-10);
// Needs the order ID *and* the email or phone on the account. Wrong ID and wrong contact give the same answer.
export async function track(req, res) {
  const order = await Order.findOne({ orderNumber: req.body.orderNumber.toUpperCase() });
  const c = order && (await CustomerProfile.findById(order.customer));
  const contact = req.body.contact.trim().toLowerCase();
  const match = c && c.isActive && (contact.includes('@') ? c.email === contact : digits(contact).length >= 7 && digits(c.phone) === digits(contact));
  if (!match) throw notFound('No order matching those details was');
  const updates = await ProductionUpdate.find({ order: order._id, visibleToCustomer: true }).sort({ createdAt: -1 });
  res.json({ success: true, order: {
    orderNumber: order.orderNumber, title: order.title, status: order.status, stage: order.stage, stages: STAGES,
    estimatedCompletion: order.estimatedCompletion, updatedAt: order.updatedAt,
    updates: updates.map((u) => ({ stage: u.stage, note: u.note, delay: u.delay, createdAt: u.createdAt })),
  }});
}
