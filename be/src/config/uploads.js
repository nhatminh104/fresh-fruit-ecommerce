import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Thư mục lưu ảnh admin tải lên. Mặc định be/uploads (không commit vào Git, sao lưu cùng database).
const beDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const uploadDir = () => path.resolve(process.env.UPLOAD_DIR || path.join(beDirectory, 'uploads'));

// Đường dẫn công khai: ảnh được phục vụ tại /uploads/images/<tên file>.
export const UPLOAD_URL_PREFIX = '/uploads';
export const IMAGE_SUBDIR = 'images';
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
