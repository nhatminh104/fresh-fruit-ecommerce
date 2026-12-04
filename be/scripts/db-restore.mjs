// Nạp file snapshot vào database (MONGODB_URI) + ảnh vào UPLOAD_DIR.
//   npm run db:restore                      -> db-snapshot/fresh-fruit.backup.gz
//   npm run db:restore -- <đường dẫn>
//   npm run db:restore -- --force           -> xóa các collection trong snapshot rồi nạp lại
// Không --force thì chỉ nạp khi database còn trống.
import path from 'node:path';
import mongoose from 'mongoose';
import { loadEnv } from './load-env.mjs';

loadEnv();
const { connectDatabase } = await import('../src/config/database.js');
const { uploadDir } = await import('../src/config/uploads.js');
const { readSnapshotFile, restoreSnapshot, DEFAULT_SNAPSHOT_FILE } = await import('../src/modules/snapshot/snapshot.service.js');

const args = process.argv.slice(2);
const force = args.includes('--force');
const fileArg = args.find((arg) => !arg.startsWith('--'));
// npm chạy script trong be/: đường dẫn tương đối tính từ thư mục người dùng gõ lệnh (INIT_CWD).
const file = fileArg ? path.resolve(process.env.INIT_CWD || process.cwd(), fileArg) : DEFAULT_SNAPSHOT_FILE;
try {
  const snapshot = await readSnapshotFile(file);
  const db = await connectDatabase();
  const result = await restoreSnapshot(mongoose.connection.db, snapshot, uploadDir(), { force });
  const counts = Object.entries(result.collections).map(([name, count]) => `${name} ${count}`).join(', ');
  console.log(`Đã nạp vào database ${db.name}: ${counts}; ${result.images} ảnh.`);
} catch (error) {
  console.error(`Không nạp được snapshot: ${error.code === 'ENOENT' ? `không thấy file ${file}` : error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
