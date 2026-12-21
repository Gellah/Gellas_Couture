import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

export async function sendPasswordLink(to, link) {
  if (env.smtp.host) {
    const t = nodemailer.createTransport({ host: env.smtp.host, port: env.smtp.port, secure: env.smtp.port === 465, auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined });
    await t.sendMail({ from: env.mailFrom, to, subject: "Set your Gella's Couture password", text: `Use this link to set your password:\n\n${link}\n\nIf you didn't request this, you can ignore this email.` });
  } else if (!env.isProd) {
    console.log(`\n[dev] Password link for ${to}:\n${link}\n`);
  } else {
    console.error('SMTP is not configured: password link email was not sent');
  }
}
