import crypto from 'node:crypto';
import User from '../users/user.model.js';
import { revokeSessions } from '../auth/auth.service.js';
import { NOT_DELETED } from '../users/user.status.js';
import { inTransaction } from '../../utils/transaction.js';
import { ApiError } from '../../utils/ApiError.js';
import { hashPassword } from '../../utils/password.js';
import { assertObjectId, buildFieldUpdate } from './admin.helpers.js';

// Danh sách tài khoản cho Admin: bỏ tài khoản đã xóa và chính Admin đang đăng nhập (tránh tự khóa/xóa mình).
export const listUsers = (actorId) =>
  User.find({ ...NOT_DELETED, ...(actorId ? { _id: { $ne: actorId } } : {}) }).sort({ createdAt: -1 }).lean();
export async function getUser(userId) { const user = await User.findById(assertObjectId(userId, 'Mã người dùng')).lean(); if (!user) throw new ApiError(404, 'Không tìm thấy người dùng'); return user; }

// Admin chỉ quản lý Khách hàng: sửa hồ sơ, Khóa / Mở khóa, Xóa tài khoản. Không đổi vai trò (không thể nâng khách
// lên Admin), không thao tác trên tài khoản Admin hay tài khoản đã xóa.
const USER_FIELDS = ['fullName', 'phone', 'status'];
async function findManagedCustomer(userId, actorId, session = null) {
  assertObjectId(userId, 'Mã người dùng');
  if (actorId && String(userId) === String(actorId)) {
    throw new ApiError(400, 'Không thể tự thay đổi trạng thái tài khoản của chính mình');
  }
  const target = await User.findById(userId).session(session).lean();
  if (!target || target.status === 'deleted') throw new ApiError(404, 'Không tìm thấy người dùng');
  if (target.role !== 'customer') throw new ApiError(400, 'Chỉ quản lý được tài khoản khách hàng');
  return target;
}

export async function updateUser(userId, payload, actorId) {
  await findManagedCustomer(userId, actorId);
  const user = await User.findOneAndUpdate(
    { _id: userId, role: 'customer', ...NOT_DELETED },
    buildFieldUpdate(payload, USER_FIELDS),
    { new: true, runValidators: true }
  );
  if (!user) throw new ApiError(404, 'Không tìm thấy người dùng');
  return user;
}

// Xóa mềm: tài khoản không đăng nhập được và biến khỏi danh sách, nhưng Đơn hàng / Đánh giá vẫn giữ để đối soát.
// Email vẫn bị giữ nên không đăng ký lại được bằng email đó.
export async function deleteUser(userId, actorId) {
  await findManagedCustomer(userId, actorId);
  await inTransaction(async (session) => {
    const result = await User.updateOne(
      { _id: userId, role: 'customer', ...NOT_DELETED },
      { $set: { status: 'deleted', deletedAt: new Date() } },
      { session }
    );
    if (result.matchedCount !== 1) throw new ApiError(404, 'Không tìm thấy người dùng');
    await revokeSessions(userId, session);
  });
  return { deleted: true };
}

// Mật khẩu tạm 10 ký tự, luôn có chữ và số để qua quy tắc mật khẩu khi khách đổi lại.
function generateTemporaryPassword() {
  const letters = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
  const digits = '23456789';
  const all = letters + digits;
  const chars = [letters[crypto.randomInt(letters.length)], digits[crypto.randomInt(digits.length)]];
  while (chars.length < 10) chars.push(all[crypto.randomInt(all.length)]);
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

// Chưa có dịch vụ email nên khách quên mật khẩu liên hệ cửa hàng; admin đặt mật khẩu tạm và báo cho khách.
// Mật khẩu chỉ trả về một lần, mọi phiên đăng nhập cũ của khách bị thu hồi.
export async function setTemporaryPassword(userId, actorId) {
  if (actorId && String(userId) === String(actorId)) {
    throw new ApiError(400, 'Không thể đặt mật khẩu tạm cho chính mình, hãy dùng chức năng đổi mật khẩu');
  }
  const target = await User.findById(assertObjectId(userId, 'Mã người dùng')).lean();
  if (!target || target.status === 'deleted') throw new ApiError(404, 'Không tìm thấy người dùng');
  if (target.role !== 'customer') throw new ApiError(400, 'Chỉ đặt mật khẩu tạm cho tài khoản khách hàng');

  const temporaryPassword = generateTemporaryPassword();
  const passwordHash = await hashPassword(temporaryPassword);
  await inTransaction(async (session) => {
    await User.updateOne(
      { _id: target._id },
      { $set: { password: passwordHash }, $unset: { passwordResetTokenHash: 1, passwordResetExpiresAt: 1 } },
      { session }
    );
    await revokeSessions(target._id, session);
  });
  return { temporaryPassword };
}
