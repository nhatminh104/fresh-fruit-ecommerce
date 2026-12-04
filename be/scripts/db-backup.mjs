// Sao lưu database (MONGODB_URI) + ảnh tải lên vào một file để chuyển sang máy khác.
//   npm run db:backup                 -> db-snapshot/fresh-fruit.backup.gz
//   npm run db:backup -- <đường dẫn>  -> file khác
// Chỉ đọc database. File chứa tài khoản, địa chỉ, đơn hàng: gửi riêng, không commit.
import path from 'node:path';
import mongoose from 'mongoose';
import { loadEnv } from './load-env.mjs';

loadEnv();
const { connectDatabase } = await import('../src/config/database.js');
const { uploadDir } = await import('../src/config/uploads.js');
const { createSnapshot, writeSnapshotFile, DEFAULT_SNAPSHOT_FILE } = await import('../src/modules/snapshot/snapshot.service.js');

// npm chạy script trong be/: đường dẫn tương đối tính từ thư mục người dùng gõ lệnh (INIT_CWD).
const file = process.argv[2] ? path.resolve(process.env.INIT_CWD || process.cwd(), process.argv[2]) : DEFAULT_SNAPSHOT_FILE;
try {
  const db = await connectDatabase();
  const snapshot = await createSnapshot(mongoose.connection.db, uploadDir());
  await writeSnapshotFile(file, snapshot);
  const counts = Object.entries(snapshot.collections).map(([name, { docs }]) => `${name} ${docs.length}`).join(', ');
  console.log(`Đã sao lưu database ${db.name}: ${counts}; ${Object.keys(snapshot.uploads).length} ảnh.`);
  console.log(`File: ${file}`);
  console.log('File có tài khoản và đơn hàng: chỉ gửi riêng cho thành viên, không commit.');
} catch (error) {
  console.error(`Không sao lưu được: ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
