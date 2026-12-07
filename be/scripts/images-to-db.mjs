// Chuyển ảnh của phiên bản cũ (thư mục be/uploads/images hoặc UPLOAD_DIR/images) vào database (GridFS).
//   npm run images:to-db
// Chạy lại nhiều lần được: ảnh đã có trong database thì bỏ qua. Không xóa file trên ổ đĩa.
import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import { loadEnv } from './load-env.mjs';

loadEnv();
const { connectDatabase } = await import('../src/config/database.js');
const { legacyUploadDir, IMAGE_SUBDIR } = await import('../src/config/uploads.js');
const { IMAGE_FILE, detectImageType, findImage, storeImage } = await import('../src/modules/uploads/upload.service.js');

const directory = path.join(legacyUploadDir(), IMAGE_SUBDIR);
try {
  const files = (await fs.readdir(directory).catch((error) => (error.code === 'ENOENT' ? [] : Promise.reject(error)))).filter((name) => IMAGE_FILE.test(name));
  const db = await connectDatabase();
  let stored = 0;
  let skipped = 0;
  for (const name of files) {
    if (await findImage(name)) { skipped += 1; continue; }
    const buffer = await fs.readFile(path.join(directory, name));
    if (detectImageType(buffer) !== name.split('.').pop()) { console.warn(`Bỏ qua ${name}: nội dung không khớp đuôi file`); skipped += 1; continue; }
    await storeImage(name, buffer);
    stored += 1;
  }
  console.log(`Database ${db.name}: đã chuyển ${stored} ảnh từ ${directory}, bỏ qua ${skipped}.`);
} catch (error) {
  console.error(`Không chuyển được ảnh: ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
