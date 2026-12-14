import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';

const beDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Ưu tiên .env ở root theo tài liệu project, đồng thời hỗ trợ .env trong be.
dotenv.config({ path: path.resolve(beDirectory, '..', '.env') });
dotenv.config({ path: path.join(beDirectory, '.env') });

const { default: app } = await import('./app.js');
const { connectDatabase } = await import('./config/database.js');

const port = process.env.PORT || 5000;
// Chạy local chỉ nhận kết nối từ máy mình; trên host (Render) đặt HOST=0.0.0.0.
const host = process.env.HOST?.trim() || '127.0.0.1';
// Chu kỳ quét đơn quá hạn (Thanh toán mock chưa trả, đang giao chưa phản hồi).
const ORDER_SWEEP_INTERVAL_MS = 5 * 60 * 1000;
try {
  const db = await connectDatabase();
  console.log(`MongoDB connected to ${db.name} (replica set ${db.replicaSet})`);
  // Đánh giá cũ chưa duyệt phải ẩn trước khi API phục vụ (đánh giá giờ hiển thị ngay, Admin ẩn sau).
  const { migrateLegacyApproval } = await import('./modules/reviews/review.service.js');
  const migratedReviews = await migrateLegacyApproval();
  if (migratedReviews) console.log(`Đã chuyển ${migratedReviews} đánh giá cũ sang cơ chế ẩn/hiện`);
  const server = app.listen(port, host, () => console.log(`Fresh Fruit API listening on ${port}`));
  // Định kỳ: hủy đơn Thanh toán mock quá hạn chưa trả tiền (trả lại tồn kho và lượt voucher),
  // và tự Đã nhận hàng cho đơn đang giao quá hạn mà khách chưa phản hồi.
  const { expireUnpaidOrders, autoReceiveShippedOrders } = await import('./modules/orders/order.service.js');
  const sweepOrders = () => Promise.all([
    expireUnpaidOrders()
      .then((count) => count && console.log(`Đã tự hủy ${count} đơn quá hạn thanh toán`))
      .catch((error) => console.error('Tự hủy đơn quá hạn thất bại:', error.message)),
    autoReceiveShippedOrders()
      .then((count) => count && console.log(`Đã tự xác nhận ${count} đơn đang giao quá hạn`))
      .catch((error) => console.error('Tự xác nhận đơn đang giao thất bại:', error.message))
  ]);
  setInterval(sweepOrders, ORDER_SWEEP_INTERVAL_MS).unref();
  sweepOrders();
  const shutdown = async (signal) => {
    console.log(`${signal} received, shutting down Fresh Fruit API`);
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
  };
  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
} catch (error) {
  console.error('Database connection failed:', error.message);
  process.exit(1);
}
