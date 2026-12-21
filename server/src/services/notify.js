import { Notification, User, CustomerProfile } from '../models/index.js';

// All notifications pass through here. To add email/SMS later, add another channel in deliver().
async function deliver(userIds, payload) {
  if (!userIds.length) return;
  await Notification.insertMany(userIds.map((user) => ({ user, ...payload })));
}

export async function notifyAdmins(permission, payload) {
  try {
    const admins = await User.find({ role: 'admin', isActive: true, $or: [{ isSuperAdmin: true }, { permissions: permission }] }).select('_id');
    await deliver(admins.map((a) => a._id), payload);
  } catch (e) { console.error('Notification failed:', e.message); }
}

export async function notifyCustomer(customerId, payload) {
  try {
    const c = await CustomerProfile.findById(customerId).select('user');
    if (c) await deliver([c.user], payload);
  } catch (e) { console.error('Notification failed:', e.message); }
}
