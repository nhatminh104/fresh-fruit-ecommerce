import crypto from 'node:crypto';
import User from '../users/user.model.js';
import { revokeSessions } from '../auth/auth.service.js';
import { inTransaction } from '../../utils/transaction.js';
import { lockUsers } from '../users/user.lock.js';
import { ApiError } from '../../utils/ApiError.js';
import { hashPassword } from '../../utils/password.js';
import { assertObjectId, pickFilledFields, buildFieldUpdate } from './admin.helpers.js';

export const listUsers = () => User.find().sort({ createdAt: -1 }).lean();
export async function getUser(userId) { const user = await User.findById(assertObjectId(userId, 'Mã người dùng')).lean(); if (!user) throw new ApiError(404, 'Không tìm thấy người dùng'); return user; }
const USER_FIELDS = ['fullName', 'phone', 'role', 'status'];
export async function updateUser(userId, payload, actorId) {
  const set = pickFilledFields(payload, USER_FIELDS);
  if (actorId && String(userId) === String(actorId) && (set.role !== undefined || set.status !== undefined)) {
    throw new ApiError(400, 'Không thể tự thay đổi vai trò hoặc trạng thái tài khoản của chính mình');
  }
  assertObjectId(userId, 'Mã người dùng');
  const demotesAdmin =
    (set.role !== undefined && set.role !== 'admin') ||
    (set.status !== undefined && set.status !== 'active');

  // Đếm-rồi-ghi trong transaction và khóa mọi admin còn lại: hai admin hạ quyền nhau cùng lúc
  // xung đột ghi, một transaction chạy lại và thấy không còn admin nào khác.
  return inTransaction(async (session) => {
    const target = await User.findById(userId).session(session).lean();
    if (!target) throw new ApiError(404, 'Không tìm thấy người dùng');
    if (target.role === 'admin' && demotesAdmin) {
      const otherAdmins = { _id: { $ne: target._id }, role: 'admin', status: 'active' };
      const otherActiveAdmins = await User.countDocuments(otherAdmins).session(session);
      if (otherActiveAdmins === 0) {
        throw new ApiError(400, 'Không thể hạ quyền hoặc vô hiệu hóa quản trị viên đang hoạt động cuối cùng');
      }
      await lockUsers(otherAdmins, session);
    }
    return User.findByIdAndUpdate(userId, buildFieldUpdate(payload, USER_FIELDS), { new: true, runValidators: true, session });
  });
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
  if (!target) throw new ApiError(404, 'Không tìm thấy người dùng');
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
