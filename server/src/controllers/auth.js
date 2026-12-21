import bcrypt from 'bcrypt';
import { env } from '../config/env.js';
import { User, CustomerProfile } from '../models/index.js';
import { ApiError, bad } from '../utils/errors.js';
import { createCustomer, hashPassword, issuePasswordLink, sha256, signToken } from '../services/accounts.js';
import { notifyAdmins } from '../services/notify.js';
import { sendPasswordLink } from '../services/mail.js';

const session = async (user) => ({
  success: true, token: signToken(user), user,
  profile: user.role === 'customer' ? await CustomerProfile.findOne({ user: user._id }) : null,
});

export async function register(req, res) {
  const { password, ...data } = req.body;
  const { user, profile } = await createCustomer(data, password);
  await notifyAdmins('customers', { type: 'registration', title: 'New customer registration', message: `${profile.fullName} (${profile.customerId}) just registered.`, link: `/admin/customers/${profile._id}` });
  res.status(201).json(await session(user));
}

export async function login(req, res) {
  const user = await User.findOne({ email: req.body.email }).select('+password +tokenVersion');
  if (!user || !(await bcrypt.compare(req.body.password, user.password))) throw new ApiError(401, 'Incorrect email or password');
  if (!user.isActive) throw new ApiError(403, 'This account has been deactivated');
  res.json(await session(user));
}

export async function logout(req, res) {
  await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } });
  res.json({ success: true, message: 'Logged out' });
}

export async function me(req, res) {
  res.json({ success: true, user: req.user, profile: req.user.role === 'customer' ? await CustomerProfile.findOne({ user: req.user._id }) : null });
}

export async function forgotPassword(req, res) {
  const out = { success: true, message: 'If that email is registered, a password reset link has been sent.' };
  const user = await User.findOne({ email: req.body.email, isActive: true });
  if (user) {
    const { token, link } = await issuePasswordLink(user);
    sendPasswordLink(user.email, link).catch((e) => console.error('Mail failed:', e.message));
    if (env.exposeResetToken) out.devResetToken = token;
  }
  res.json(out);
}

export async function resetPassword(req, res) {
  // Matching and clearing the token in one operation makes it strictly single-use.
  const user = await User.findOneAndUpdate(
    { resetTokenHash: sha256(req.body.token), resetTokenExpires: { $gt: new Date() } },
    { $set: { password: await hashPassword(req.body.password) }, $unset: { resetTokenHash: 1, resetTokenExpires: 1 }, $inc: { tokenVersion: 1 } });
  if (!user) throw bad('This reset link is invalid or has expired');
  res.json({ success: true, message: 'Password updated. You can now log in.' });
}

export async function changePassword(req, res) {
  const user = await User.findById(req.user._id).select('+password +tokenVersion');
  if (!(await bcrypt.compare(req.body.currentPassword, user.password))) throw bad('Your current password is incorrect');
  user.password = await hashPassword(req.body.newPassword);
  user.tokenVersion += 1;
  await user.save();
  res.json({ success: true, message: 'Password changed', token: signToken(user) });
}
