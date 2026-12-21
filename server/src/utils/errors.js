export class ApiError extends Error {
  constructor(status, message, details) { super(message); this.status = status; this.details = details; }
}
export const bad = (m, d) => new ApiError(400, m, d);
export const notFound = (what = 'Resource') => new ApiError(404, `${what} not found`);
export const conflict = (m) => new ApiError(409, m);
export const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function paginate(query, max = 100) {
  const page = Math.max(1, parseInt(query.page) || 1);
  const limit = Math.min(max, Math.max(1, parseInt(query.limit) || 20));
  return { page, limit, skip: (page - 1) * limit };
}
export async function listPage(Model, filter, query, { sort = { createdAt: -1 }, populate } = {}) {
  const { page, limit, skip } = paginate(query);
  let q = Model.find(filter).sort(sort).skip(skip).limit(limit);
  if (populate) q = q.populate(populate);
  const [items, total] = await Promise.all([q, Model.countDocuments(filter)]);
  return { items, total, page, pages: Math.ceil(total / limit) };
}
