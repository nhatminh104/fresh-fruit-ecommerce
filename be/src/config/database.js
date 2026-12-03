import mongoose from 'mongoose';

// Đơn hàng, tồn kho, voucher và thanh toán được cập nhật trong transaction,
// nên MongoDB bắt buộc chạy dạng replica set (docs/adr/0002-bat-buoc-mongodb-replica-set.md).
export async function assertReplicaSet(connection = mongoose.connection) {
  const hello = await connection.db.admin().command({ hello: 1 });
  if (!hello.setName && hello.msg !== 'isdbgrid') {
    throw new Error('MongoDB chưa chạy dạng replica set nên không hỗ trợ transaction. Xem mục "MongoDB replica set" trong README.');
  }
  return hello.setName || 'mongos';
}

export async function connectDatabase() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) throw new Error('MONGODB_URI is not configured. Copy .env.example to .env and set MongoDB connection details.');
  mongoose.connection.on('error', (error) => console.error('MongoDB error:', error.message));
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  try {
    const replicaSet = await assertReplicaSet();
    return { connected: mongoose.connection.readyState === 1, name: mongoose.connection.name, replicaSet };
  } catch (error) {
    await mongoose.disconnect();
    throw error;
  }
}

export function databaseHealth() {
  const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  return { status: states[mongoose.connection.readyState] || 'unknown', name: mongoose.connection.name || null };
}

export async function closeDatabase() { if (mongoose.connection.readyState !== 0) await mongoose.disconnect(); }
