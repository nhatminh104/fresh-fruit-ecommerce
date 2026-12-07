import mongoose from 'mongoose';

// Chạy work(session) trong một transaction MongoDB (ADR 0002: bắt buộc replica set).
// withTransaction tự chạy lại work khi gặp xung đột ghi tạm thời, nên work phải đọc lại dữ liệu bên trong.
export async function inTransaction(work) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}
