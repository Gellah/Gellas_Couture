import { v2 as cloudinary } from 'cloudinary';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile, unlink } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from '../config/env.js';
import { bad, ApiError } from '../utils/errors.js';

export const uploadDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../uploads');
const useCloud = Boolean(env.cloudinary.cloud_name && env.cloudinary.api_key && env.cloudinary.api_secret);
if (useCloud) cloudinary.config({ ...env.cloudinary, secure: true });

// Check the file's actual bytes; the client-supplied mimetype can't be trusted.
function detect(b) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP') return 'webp';
  return null;
}

async function saveOne(file, folder, ext) {
  const meta = { originalName: file.originalname, size: file.size };
  if (useCloud) {
    const r = await new Promise((ok, fail) => {
      cloudinary.uploader.upload_stream({ folder: `gellas-couture/${folder}`, resource_type: 'image' },
        (e, out) => (e ? fail(new ApiError(502, 'Image storage service failed. Please try again')) : ok(out))).end(file.buffer);
    });
    return { ...meta, url: r.secure_url, publicId: r.public_id, provider: 'cloudinary' };
  }
  if (env.isProd) throw new ApiError(503, 'Image storage is not configured');
  const name = `${randomUUID()}.${ext}`;
  await mkdir(uploadDir, { recursive: true });
  await writeFile(path.join(uploadDir, name), file.buffer);
  return { ...meta, url: `/uploads/${name}`, publicId: name, provider: 'local' };
}

export async function saveImages(files = [], folder) {
  const exts = files.map((f) => detect(f.buffer));
  if (exts.includes(null)) throw bad('Only JPG, PNG or WEBP images are allowed');
  const saved = [];
  try {
    for (const [i, f] of files.entries()) saved.push(await saveOne(f, folder, exts[i]));
  } catch (e) { await removeImages(saved); throw e; }
  return saved;
}

export async function removeImages(images = []) {
  await Promise.allSettled(images.filter((i) => i?.publicId).map((i) =>
    i.provider === 'cloudinary' ? cloudinary.uploader.destroy(i.publicId) : unlink(path.join(uploadDir, path.basename(i.publicId)))));
}
