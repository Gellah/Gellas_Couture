import mongoose from 'mongoose';
const { Schema, model } = mongoose;
const id = Schema.Types.ObjectId;
const schema = new Schema({
  actor: { type: id, ref: 'User', required: true },
  actorName: String,
  action: { type: String, required: true },
  entity: String,
  entityId: String,
  summary: String,
  changes: Schema.Types.Mixed,
}, { timestamps: true });
export const AuditLog = model('AuditLog', schema);
