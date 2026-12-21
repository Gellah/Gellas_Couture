import { z } from 'zod';
import * as C from '../config/constants.js';

// Zod 4: a custom message for a missing value
const missing = (msg) => ({ error: (i) => (i.input === undefined ? msg : undefined) });
const str = (max = 500) => z.string().trim().max(max);
const req = (label, max = 200) => z.string(missing(`${label} is required`)).trim().min(1, `${label} is required`).max(max);
const email = z.string(missing('Email is required')).trim().toLowerCase().email('Enter a valid email address');
const phone = z.string(missing('Phone number is required')).trim().regex(/^\+?[\d\s()-]{7,20}$/, 'Enter a valid phone number');
const password = z.string(missing('Password is required')).min(8, 'Password must be at least 8 characters').max(72);
const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const date = z.coerce.date();
const optDate = z.preprocess((v) => (v === '' || v === null ? undefined : v), date.optional());

const profile = {
  fullName: req('Full name', 120), email, phone,
  address: req('Residential address', 400),
  category: z.enum(C.CATEGORIES),
  dateOfBirth: optDate,
  otherInfo: str(1000).optional(),
};

export const register = z.object({ ...profile, password });
export const login = z.object({ email, password: z.string().min(1, 'Password is required') });
export const forgot = z.object({ email });
export const reset = z.object({ token: req('Token'), password });
export const changePassword = z.object({ currentPassword: req('Current password'), newPassword: password });
export const updateOwnProfile = z.object(profile).partial();
export const adminCreateCustomer = z.object({ ...profile, adminNotes: str(3000).optional() });
export const adminUpdateCustomer = adminCreateCustomer.partial();
export const setActive = z.object({ isActive: z.boolean() });

export const measurement = z.object({
  category: z.enum(C.CATEGORIES),
  unit: z.enum(['in', 'cm']),
  values: z.record(z.string(), z.coerce.number().positive('Measurements must be greater than 0').max(500)),
  other: str(2000).optional(),
  takenAt: optDate,
}).superRefine((d, ctx) => {
  const keys = Object.keys(d.values);
  if (!keys.length) ctx.addIssue({ code: 'custom', path: ['values'], message: 'Enter at least one measurement' });
  for (const k of keys) if (!C.MEASUREMENT_FIELDS[d.category].includes(k))
    ctx.addIssue({ code: 'custom', path: ['values', k], message: `"${k}" is not a ${d.category} measurement` });
});

const links = z.preprocess(
  (v) => (typeof v === 'string' ? v.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean) : v),
  z.array(z.string().url('Each link must be a valid URL').regex(/^https?:\/\//i, 'Links must start with http:// or https://')).max(10).optional());
// The design brief that every order carries
const design = {
  description: str(3000).optional(), fabric: str().optional(), colours: str().optional(),
  instructions: str(3000).optional(), otherDetails: str(2000).optional(), links,
};
export const createOrder = z.object({ title: req('Title', 150), category: z.enum(C.CATEGORIES), ...design });
export const updateOwnOrder = z.object({ title: req('Title', 150), category: z.enum(C.CATEGORIES), ...design }).partial();
export const adminCreateOrder = createOrder.extend({
  customer: req('Customer'), totalCost: z.coerce.number().min(0).default(0),
  estimatedCompletion: optDate, assignedTo: str(120).optional(),
});
export const adminUpdateOrder = z.object({
  title: req('Title', 150), category: z.enum(C.CATEGORIES), ...design,
  totalCost: z.coerce.number().min(0), estimatedCompletion: date, assignedTo: str(120),
  status: z.enum(['active', 'on_hold', 'completed']),
  delivery: z.object({ method: str(100).optional(), address: str(400).optional() }),
  refreshMeasurements: z.boolean(),
}).partial();
export const cancelOrder = z.object({ reason: str(1000).optional() });
export const production = z.object({
  stage: z.enum(C.STAGES), note: str(2000).optional(), visibleToCustomer: z.boolean().default(true),
  delay: str(1000).optional(), estimatedCompletion: optDate, notifyCustomer: z.boolean().default(true),
});
export const track = z.object({ orderNumber: req('Order ID', 40), contact: req('Email or phone number') });

export const payOnline = z.object({ amount: z.coerce.number({ error: 'Enter an amount' }).min(100, 'The minimum online payment is ₦100').max(100000000) });
export const createPayment = z.object({
  order: req('Order'), amount: z.coerce.number().positive('Amount must be greater than 0'),
  method: z.enum(C.PAYMENT_METHODS), type: z.enum(C.PAYMENT_TYPES),
  reference: str(200).optional(), note: str(1000).optional(), paidAt: optDate,
});

export const createSlot = z.object({ start: date, durationMinutes: z.coerce.number().int().min(15).max(480).default(60) });
const apptFields = { type: z.enum(C.APPOINTMENT_TYPES), purpose: req('Purpose', 500), notes: str(2000).optional() };
export const createAppointment = z.object({ slot: objectId, ...apptFields });
export const rescheduleAppointment = z.object({ slot: objectId });
export const appointmentStatus = z.object({ status: z.enum(['approved', 'rejected', 'completed', 'cancelled']), adminNotes: str(2000).optional() });
export const appointmentNotes = z.object({ adminNotes: str(2000) });

export const sendNotification = z.object({ customer: req('Customer'), title: req('Title', 150), message: req('Message', 2000) });
export const createStaff = z.object({ name: req('Name', 120), email, password, permissions: z.array(z.enum(C.PERMISSIONS)).default([]) });
export const updateStaff = z.object({ name: req('Name', 120), permissions: z.array(z.enum(C.PERMISSIONS)), isActive: z.boolean() }).partial();

const bool = z.preprocess((v) => (v === 'true' ? true : v === 'false' ? false : v), z.boolean());
const showcase = { title: req('Title', 150), description: str(1000).optional(), category: str(60).optional(), published: bool.optional() };
export const createShowcase = z.object(showcase);
export const updateShowcase = z.object(showcase).partial();
const testimonial = { name: req('Name', 120), quote: req('Quote', 1500), detail: str(200).optional(), published: z.boolean().optional() };
export const createTestimonial = z.object(testimonial);
export const updateTestimonial = z.object(testimonial).partial();
export const settings = z.object(Object.fromEntries(
  ['tagline', 'about', 'phone', 'email', 'address', 'hours', 'whatsapp'].map((k) => [k, str(3000)])
    .concat(['instagram', 'facebook', 'tiktok'].map((k) => [k, z.union([z.literal(''), z.string().url().regex(/^https?:\/\//i)])])))).partial();

export const validate = (schema) => (req, _res, next) => { req.body = schema.parse(req.body ?? {}); next(); };
