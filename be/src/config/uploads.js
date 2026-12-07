import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Ảnh admin tải lên được lưu trong MongoDB (GridFS) và phục vụ tại /uploads/images/<tên file>.
export const UPLOAD_URL_PREFIX = '/uploads';
export const IMAGE_SUBDIR = 'images';
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

// Thư mục ảnh của phiên bản cũ (trước khi lưu ảnh trong database), chỉ để chuyển ảnh: npm run images:to-db.
const beDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const legacyUploadDir = () => path.resolve(process.env.UPLOAD_DIR || path.join(beDirectory, 'uploads'));
