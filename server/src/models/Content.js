import mongoose from 'mongoose';
const { Schema, model } = mongoose;
const id = Schema.Types.ObjectId;
export const Showcase = model('Showcase', new Schema({
  title: { type: String, required: true },
  description: String,
  category: String,
  image: { url: String, publicId: String, provider: String },
  published: { type: Boolean, default: true },
}, { timestamps: true }));

export const Testimonial = model('Testimonial', new Schema({
  name: { type: String, required: true },
  quote: { type: String, required: true },
  detail: String,
  published: { type: Boolean, default: true },
}, { timestamps: true }));

export const Settings = model('Settings', new Schema({
  key: { type: String, default: 'site', unique: true },
  tagline: String, about: String, phone: String, email: String, address: String, hours: String,
  instagram: String, facebook: String, tiktok: String, whatsapp: String,
}, { timestamps: true }));
