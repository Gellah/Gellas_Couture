import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import { requireAuth, requireCustomer, requireAdmin, requireSuperAdmin, can } from '../middleware/auth.js';
import { images } from '../middleware/upload.js';
import { validate as v } from '../validators/index.js';
import * as S from '../validators/index.js';
import * as auth from '../controllers/auth.js';
import * as pub from '../controllers/public.js';
import * as me from '../controllers/customer.js';
import * as adm from '../controllers/admin.js';
import * as note from '../controllers/notifications.js';
import * as online from '../controllers/online.js';

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: env.authRateLimitMax, standardHeaders: true, legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Please try again in a few minutes' } });

const r = Router();

/* Public */
r.get('/health', pub.health);
r.get('/public/showcase', pub.showcase);
r.get('/public/testimonials', pub.testimonials);
r.get('/public/settings', pub.settings);
r.post('/webhooks/paystack', online.webhook);
r.post('/public/track', limiter, v(S.track), pub.track);

/* Authentication */
r.post('/auth/register', limiter, v(S.register), auth.register);
r.post('/auth/login', limiter, v(S.login), auth.login);
r.post('/auth/forgot-password', limiter, v(S.forgot), auth.forgotPassword);
r.post('/auth/reset-password', limiter, v(S.reset), auth.resetPassword);
r.get('/auth/me', requireAuth, auth.me);
r.post('/auth/logout', requireAuth, auth.logout);
r.patch('/auth/change-password', requireAuth, limiter, v(S.changePassword), auth.changePassword);

/* Notifications (customers and admins, each sees their own) */
r.get('/notifications', requireAuth, note.list);
r.patch('/notifications/read-all', requireAuth, note.markAllRead);
r.patch('/notifications/:id/read', requireAuth, note.markRead);
r.delete('/notifications/:id', requireAuth, note.remove);

/* Customer: everything is scoped to the logged-in customer */
const c = [requireAuth, requireCustomer];
r.get('/me/dashboard', c, me.dashboard);
r.get('/me/profile', c, me.getProfile);
r.patch('/me/profile', c, v(S.updateOwnProfile), me.updateProfile);
r.get('/me/measurements', c, me.getMeasurements);
r.put('/me/measurements', c, v(S.measurement), me.putMeasurements);
r.get('/me/measurements/history', c, me.measurementHistory);
r.get('/me/orders', c, me.listOrders);
r.post('/me/orders', c, images('images', 6), v(S.createOrder), me.createOrder);
r.patch('/me/orders/:id', c, v(S.updateOwnOrder), me.updateOrder);
r.get('/me/orders/:id', c, me.getOrder);
r.patch('/me/orders/:id/cancel', c, v(S.cancelOrder), me.cancelOrder);
r.get('/me/payments', c, me.listPayments);
r.post('/me/orders/:id/pay', c, v(S.payOnline), online.initialize);
r.get('/me/payments/paystack/verify', c, online.verify);
r.get('/me/slots', c, adm.openSlots);
r.get('/me/appointments', c, me.listAppointments);
r.post('/me/appointments', c, v(S.createAppointment), me.createAppointment);
r.patch('/me/appointments/:id/reschedule', c, v(S.rescheduleAppointment), me.rescheduleAppointment);
r.patch('/me/appointments/:id/cancel', c, me.cancelAppointment);

/* Admin */
const a = (perm) => [requireAuth, requireAdmin, can(perm)];
r.get('/admin/stats', requireAuth, requireAdmin, adm.stats);

r.get('/admin/customers', a('customers'), adm.listCustomers);
r.post('/admin/customers', a('customers'), v(S.adminCreateCustomer), adm.createCustomerManual);
r.get('/admin/customers/:id', a('customers'), adm.getCustomer);
r.patch('/admin/customers/:id', a('customers'), v(S.adminUpdateCustomer), adm.updateCustomer);
r.patch('/admin/customers/:id/status', a('customers'), v(S.setActive), adm.setCustomerStatus);
r.post('/admin/customers/:id/password-link', a('customers'), adm.customerResetLink);
r.delete('/admin/customers/:id', a('customers'), adm.deleteCustomer);

r.get('/admin/measurements', a('measurements'), adm.listMeasurements);
r.get('/admin/customers/:id/measurements', a('measurements'), adm.getMeasurements);
r.put('/admin/customers/:id/measurements', a('measurements'), v(S.measurement), adm.putMeasurements);
r.patch('/admin/customers/:id/measurements/verify', a('measurements'), adm.verifyMeasurements);
r.get('/admin/customers/:id/measurements/history', a('measurements'), adm.measurementHistory);

r.get('/admin/orders', a('orders'), adm.listOrders);
r.post('/admin/orders', a('orders'), images('images', 6), v(S.adminCreateOrder), adm.createOrder);
r.get('/admin/orders/:id', a('orders'), adm.getOrder);
r.patch('/admin/orders/:id', a('orders'), v(S.adminUpdateOrder), adm.updateOrder);
r.patch('/admin/orders/:id/cancel', a('orders'), v(S.cancelOrder), adm.cancelOrder);
r.get('/admin/orders/:id/production', a('orders'), adm.listProduction);
r.post('/admin/orders/:id/production', a('orders'), v(S.production), adm.addProduction);

r.get('/admin/payments', a('payments'), adm.listPayments);
r.get('/admin/payments/outstanding', a('payments'), adm.outstanding);
r.post('/admin/payments', a('payments'), v(S.createPayment), adm.createPayment);
r.patch('/admin/payments/:id/verify', a('payments'), adm.verifyPayment);
r.patch('/admin/payments/:id/reject', a('payments'), adm.rejectPayment);

r.get('/admin/slots', a('appointments'), adm.listSlots);
r.post('/admin/slots', a('appointments'), v(S.createSlot), adm.createSlot);
r.delete('/admin/slots/:id', a('appointments'), adm.deleteSlot);
r.get('/admin/appointments', a('appointments'), adm.listAppointments);
r.patch('/admin/appointments/:id/status', a('appointments'), v(S.appointmentStatus), adm.setAppointmentStatus);
r.patch('/admin/appointments/:id/reschedule', a('appointments'), v(S.rescheduleAppointment), adm.rescheduleAppointment);
r.patch('/admin/appointments/:id/notes', a('appointments'), v(S.appointmentNotes), adm.setAppointmentNotes);

r.post('/admin/notifications', a('notifications'), v(S.sendNotification), adm.sendNotification);

const owner = [requireAuth, requireAdmin, requireSuperAdmin];
r.get('/admin/staff', owner, adm.listStaff);
r.post('/admin/staff', owner, v(S.createStaff), adm.createStaff);
r.patch('/admin/staff/:id', owner, v(S.updateStaff), adm.updateStaff);
r.delete('/admin/staff/:id', owner, adm.deleteStaff);
r.get('/admin/audit-logs', a('audit'), adm.listAudit);

r.get('/admin/showcase', a('content'), adm.listShowcase);
r.post('/admin/showcase', a('content'), images('images', 10), v(S.createShowcase), adm.createShowcase);
r.patch('/admin/showcase/:id', a('content'), v(S.updateShowcase), adm.updateShowcase);
r.delete('/admin/showcase/:id', a('content'), adm.deleteShowcase);
r.get('/admin/testimonials', a('content'), adm.listTestimonials);
r.post('/admin/testimonials', a('content'), v(S.createTestimonial), adm.createTestimonial);
r.patch('/admin/testimonials/:id', a('content'), v(S.updateTestimonial), adm.updateTestimonial);
r.delete('/admin/testimonials/:id', a('content'), adm.deleteTestimonial);
r.put('/admin/settings', a('content'), v(S.settings), adm.updateSettings);

export default r;
