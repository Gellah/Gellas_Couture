import mongoose from 'mongoose';
const { Schema, model } = mongoose;
const id = Schema.Types.ObjectId;
const Counter = model('Counter', new Schema({ _id: String, seq: { type: Number, default: 0 } }));
export async function nextNumber(prefix) {
  const year = new Date().getFullYear();
  const c = await Counter.findOneAndUpdate(
    { _id: `${prefix}-${year}` }, { $inc: { seq: 1 } }, { returnDocument: 'after', upsert: true });
  return `${prefix}-${year}-${String(c.seq).padStart(4, '0')}`;
}
// Create a numbered document. If the counter has fallen behind the numbers already in use
// (duplicate key), move the counter past the highest existing number and try again.
export async function createNumbered(Model, field, prefix, data, tries = 8) {
  for (let i = 0; i < tries; i++) {
    const number = await nextNumber(prefix);
    try { return await Model.create({ ...data, [field]: number }); }
    catch (e) {
      if (e.code !== 11000 || (e.keyPattern && !e.keyPattern[field]) || i === tries - 1) throw e;
      const year = new Date().getFullYear();
      // Read every number already used this year and move the counter past the biggest one
      const used = await Model.find({ [field]: new RegExp(`^${prefix}-${year}-`) }).select(field).lean();
      const seq = Math.max(0, ...used.map((d) => parseInt(String(d[field]).split('-').pop(), 10) || 0));
      console.error(`Duplicate ${field}: counter moved to at least ${seq} after ${used.length} existing records`);
      if (seq > 0) await Counter.updateOne({ _id: `${prefix}-${year}` }, { $max: { seq } });
    }
  }
}
export { Counter };
