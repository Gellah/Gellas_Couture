import { AuditLog } from '../models/index.js';
export async function audit(req, action, entity, entityId, summary, changes) {
  try {
    await AuditLog.create({ actor: req.user._id, actorName: req.user.name, action, entity, entityId: String(entityId), summary, changes });
  } catch (e) { console.error('Audit log failed:', e.message); }
}
