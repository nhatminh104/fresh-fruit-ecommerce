// Tạo tài khoản admin cho database mới (chạy một lần sau khi cài đặt).
//   ADMIN_EMAIL=...  ADMIN_PASSWORD=...  [ADMIN_NAME=...]  trong .env (hoặc biến môi trường)
//   npm --prefix be run create-admin
// Email đã là admin thì không làm gì (không đổi mật khẩu); email của khách hàng thì từ chối.
// Không in mật khẩu ra màn hình.
import mongoose from 'mongoose';
import { loadEnv } from './load-env.mjs';

loadEnv();

const { connectDatabase } = await import('../src/config/database.js');
const { createAdmin } = await import('../src/modules/users/admin-bootstrap.js');

try {
  const db = await connectDatabase();
  const result = await createAdmin({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD, fullName: process.env.ADMIN_NAME });
  console.log(
    result.status === 'created'
      ? `Đã tạo admin ${result.email} trong database ${db.name}. Có thể xóa ADMIN_PASSWORD khỏi .env và đổi mật khẩu sau khi đăng nhập.`
      : `${result.email} đã là admin trong database ${db.name}, không thay đổi gì.`
  );
} catch (error) {
  console.error(`Không tạo được admin: ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
