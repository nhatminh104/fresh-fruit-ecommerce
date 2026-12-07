import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { ApiError } from '../../utils/ApiError.js';
import { IMAGE_SUBDIR, UPLOAD_URL_PREFIX } from '../../config/uploads.js';

// Ảnh lưu trong MongoDB (GridFS, bucket "images"), không ghi ra ổ đĩa: host miễn phí (Render, Vercel)
// không giữ file qua mỗi lần khởi động lại, và ảnh đi cùng database khi sao lưu/chuyển máy.
const BUCKET = 'images';
const CONTENT_TYPES = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
// Tên file do server đặt: <uuid>.<jpg|png|webp>.
export const IMAGE_FILE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/;

const imageBucket = (db = mongoose.connection.db) => new mongoose.mongo.GridFSBucket(db, { bucketName: BUCKET });

// Nhận diện ảnh theo vài byte đầu của file, không tin Content-Type hay đuôi file do client gửi.
export function detectImageType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg';
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  return null;
}

export function findImage(name, db) {
  if (!IMAGE_FILE.test(String(name))) return Promise.resolve(null);
  return imageBucket(db).find({ filename: name }).limit(1).next();
}

// Ghi ảnh với tên cho trước (dùng khi lưu ảnh mới và khi chuyển ảnh cũ từ ổ đĩa vào database).
export function storeImage(name, buffer, db) {
  return new Promise((resolve, reject) => {
    imageBucket(db).openUploadStream(name).on('error', reject).on('finish', resolve).end(buffer);
  });
}

// Lưu ảnh với tên ngẫu nhiên, trả về đường dẫn công khai để gán vào Product.images / Category.image.
export async function saveImage(buffer) {
  const ext = detectImageType(buffer);
  if (!ext) throw new ApiError(400, 'Chỉ nhận ảnh JPG, PNG hoặc WebP');
  const name = `${crypto.randomUUID()}.${ext}`;
  await storeImage(name, buffer);
  return { url: `${UPLOAD_URL_PREFIX}/${IMAGE_SUBDIR}/${name}` };
}

// GET /uploads/images/:file. Tên là UUID không bao giờ đổi nội dung nên cho trình duyệt cache lâu.
// nosniff: trình duyệt không đoán lại kiểu file. Không có ảnh thì chuyển tiếp để trả 404.
export async function sendImage(req, res, next) {
  const file = await findImage(req.params.file);
  if (!file) return next();
  res.set({
    'Content-Type': CONTENT_TYPES[file.filename.split('.').pop()],
    'Content-Length': String(file.length),
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff'
  });
  imageBucket()
    .openDownloadStream(file._id)
    .on('error', (error) => (res.headersSent ? res.destroy(error) : next(error)))
    .pipe(res);
}
