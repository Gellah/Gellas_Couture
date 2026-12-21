import { Notification } from '../models/index.js';
import { notFound, listPage } from '../utils/errors.js';

export async function list(req, res) {
  const filter = { user: req.user._id };
  if (req.query.unread === 'true') filter.read = false;
  const [page, unread] = await Promise.all([listPage(Notification, filter, req.query), Notification.countDocuments({ user: req.user._id, read: false })]);
  res.json({ success: true, ...page, unread });
}
export async function markRead(req, res) {
  const n = await Notification.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, { read: true }, { returnDocument: 'after' });
  if (!n) throw notFound('Notification');
  res.json({ success: true, notification: n });
}
export async function markAllRead(req, res) {
  await Notification.updateMany({ user: req.user._id, read: false }, { read: true });
  res.json({ success: true, message: 'All notifications marked as read' });
}
export async function remove(req, res) {
  const n = await Notification.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!n) throw notFound('Notification');
  res.json({ success: true, message: 'Notification deleted' });
}
