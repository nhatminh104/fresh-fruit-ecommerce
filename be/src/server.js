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
try {
  const db = await connectDatabase();
  console.log(`MongoDB connected to ${db.name} (replica set ${db.replicaSet})`);
  const server = app.listen(port, host, () => console.log(`Fresh Fruit API listening on ${port}`));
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
