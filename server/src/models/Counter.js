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
export { Counter };
