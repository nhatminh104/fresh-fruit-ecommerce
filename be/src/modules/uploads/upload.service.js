import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { ApiError } from '../../utils/ApiError.js';
import { IMAGE_SUBDIR, UPLOAD_URL_PREFIX, uploadDir } from '../../config/uploads.js';

// Nhận diện ảnh theo vài byte đầu của file, không tin Content-Type hay đuôi file do client gửi.
export function detectImageType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg';
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  return null;
}

// Lưu ảnh với tên ngẫu nhiên, trả về đường dẫn công khai để gán vào Product.images / Category.image.
export async function saveImage(buffer) {
  const ext = detectImageType(buffer);
  if (!ext) throw new ApiError(400, 'Chỉ nhận ảnh JPG, PNG hoặc WebP');
  const dir = path.join(uploadDir(), IMAGE_SUBDIR);
  await fs.mkdir(dir, { recursive: true });
  const name = `${crypto.randomUUID()}.${ext}`;
  await fs.writeFile(path.join(dir, name), buffer, { flag: 'wx' });
  return { url: `${UPLOAD_URL_PREFIX}/${IMAGE_SUBDIR}/${name}` };
}
