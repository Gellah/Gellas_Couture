import multer from 'multer';

export function errorHandler(err, _req, res, _next) {
  let status = err.status || 500, message = err.message, details = err.details;
  if (err.name === 'ZodError') {
    status = 400; message = 'Validation failed';
    details = err.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
  } else if (err.name === 'CastError') { status = 400; message = `Invalid value for "${err.path}"`; }
  else if (err.name === 'ValidationError') { status = 400; }
  else if (err.code === 11000) {
    status = 409;
    const field = Object.keys(err.keyPattern || {})[0];
    console.error('Duplicate value on', field, err.keyValue);
    message = field ? `A record with that ${field} already exists` : 'A record with that value already exists';
  }
  else if (err instanceof multer.MulterError) {
    status = 400;
    message = { LIMIT_FILE_SIZE: 'Each image must be 5 MB or smaller', LIMIT_FILE_COUNT: 'Too many images', LIMIT_UNEXPECTED_FILE: 'Too many images or unexpected file field' }[err.code] || err.message;
  } else if (err.type === 'entity.parse.failed') { status = 400; message = 'Malformed JSON body'; }
  else if (err.type === 'entity.too.large') { status = 413; message = 'Request body too large'; }
  if (status >= 500) { console.error(err); message = 'Something went wrong on the server'; }
  res.status(status).json({ success: false, message, ...(details ? { errors: details } : {}) });
}
