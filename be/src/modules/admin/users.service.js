import crypto from 'node:crypto';
import User from '../users/user.model.js';
import AuthSession from '../auth/auth.model.js';
import { ApiError } from '../../utils/ApiError.js';
import { hashPassword } from '../../utils/password.js';
import { assertObjectId, pick } from './admin.helpers.js';

export const listUsers = () => User.find().sort({ createdAt: -1 }).lean();
export async function getUser(userId) { const user = await User.findById(assertObjectId(userId, 'Mã người dùng')).lean(); if (!user) throw new ApiError(404, 'Không tìm thấy người dùng'); return user; }
export async function updateUser(userId, payload, actorId) {
  const set = pick(payload, ['fullName', 'phone', 'role', 'status']);
  if (actorId && String(userId) === String(actorId) && (set.role !== undefined || set.status !== undefined)) {
    throw new ApiError(400, 'Không thể tự thay đổi vai trò hoặc trạng thái tài khoản của chính mình');
  }
  const target = await User.findById(assertObjectId(userId, 'Mã người dùng')).lean();
  if (!target) throw new ApiError(404, 'Không tìm thấy người dùng');
  const demotesAdmin =
    (set.role !== undefined && set.role !== 'admin') ||
    (set.status !== undefined && set.status !== 'active');
  if (target.role === 'admin' && demotesAdmin) {
    const otherActiveAdmins = await User.countDocuments({
      _id: { $ne: target._id },
      role: 'admin',
      status: 'active'
    });
    if (otherActiveAdmins === 0) {
      throw new ApiError(400, 'Không thể hạ quyền hoặc vô hiệu hóa quản trị viên đang hoạt động cuối cùng');
    }
  }
  const user = await User.findByIdAndUpdate(assertObjectId(userId, 'Mã người dùng'), { $set: set }, { new: true, runValidators: true });
  if (!user) throw new ApiError(404, 'Không tìm thấy người dùng');
  return user;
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
  await User.updateOne(
    { _id: target._id },
    { $set: { password: await hashPassword(temporaryPassword) }, $unset: { passwordResetTokenHash: 1, passwordResetExpiresAt: 1 } }
  );
  await AuthSession.updateMany({ user: target._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
  return { temporaryPassword };
}
