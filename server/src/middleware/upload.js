import multer from 'multer';
export const images = (field, max) =>
  multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: max, fields: 30 } }).array(field, max);
