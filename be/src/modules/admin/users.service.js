import crypto from 'node:crypto';
import User from '../users/user.model.js';
import { revokeSessions } from '../auth/auth.service.js';
import { BLOCKED, DELETED, NOT_DELETED } from '../users/user.status.js';
import { inTransaction } from '../../utils/transaction.js';
import { ApiError } from '../../utils/ApiError.js';
import { hashPassword } from '../../utils/password.js';
import { assertObjectId } from './admin.helpers.js';

// Danh sách tài khoản cho Admin: bỏ tài khoản đã xóa và chính Admin đang đăng nhập (tránh tự khóa/xóa mình).
export const listUsers = (actorId) =>
  User.find({ ...NOT_DELETED, ...(actorId ? { _id: { $ne: actorId } } : {}) }).sort({ createdAt: -1 }).lean();
export async function getUser(userId) { const user = await User.findById(assertObjectId(userId, 'Mã người dùng')).lean(); if (!user) throw new ApiError(404, 'Không tìm thấy người dùng'); return user; }

// Admin chỉ quản lý Khách hàng (GLOSSARY: Admin): Khóa / Mở khóa, Xóa tài khoản, đặt Mật khẩu tạm. Không sửa hồ sơ,
// không đổi vai trò, không thao tác trên tài khoản Admin, tài khoản đã xóa hay chính mình.
const MANAGED_CUSTOMER = { role: 'customer', ...NOT_DELETED };
async function findManagedCustomer(userId, actorId, selfMessage = 'Không thể tự thay đổi trạng thái tài khoản của chính mình') {
  assertObjectId(userId, 'Mã người dùng');
  if (actorId && String(userId) === String(actorId)) throw new ApiError(400, selfMessage);
  const target = await User.findById(userId).lean();
  if (!target || target.status === DELETED) throw new ApiError(404, 'Không tìm thấy người dùng');
  if (target.role !== 'customer') throw new ApiError(400, 'Chỉ quản lý được tài khoản khách hàng');
  return target;
}

// Cập nhật một khách đang quản lý được trong transaction, kèm thu hồi phiên và link đặt lại mật khẩu khi cần.
// Điều kiện MANAGED_CUSTOMER trên chính lệnh ghi: khách vừa bị xóa giữa chừng thì không ghi đè.
async function updateManagedCustomer(userId, update, { revoke }) {
  return inTransaction(async (session) => {
    const user = await User.findOneAndUpdate({ _id: userId, ...MANAGED_CUSTOMER }, update, { new: true, runValidators: true, session });
    if (!user) throw new ApiError(404, 'Không tìm thấy người dùng');
    if (revoke) await revokeSessions(userId, session);
    return user;
  });
}

// Link đặt lại mật khẩu đã gửi hết hiệu lực khi tài khoản bị khóa, bị xóa hay được đặt mật khẩu tạm.
const CLEAR_RESET_TOKEN = { passwordResetTokenHash: 1, passwordResetExpiresAt: 1 };

// Khóa / Mở khóa. Khóa thì đăng xuất khách khỏi mọi thiết bị (GLOSSARY: Khóa tài khoản): mở khóa sau đó
// không làm sống lại phiên cũ, kể cả phiên của người đã chiếm tài khoản.
export async function updateUser(userId, { status }, actorId) {
  await findManagedCustomer(userId, actorId);
  const blocking = status === BLOCKED;
  return updateManagedCustomer(userId, { $set: { status }, ...(blocking ? { $unset: CLEAR_RESET_TOKEN } : {}) }, { revoke: blocking });
}

// Xóa mềm: tài khoản không đăng nhập được và biến khỏi danh sách; Đơn hàng còn để đối soát, Đánh giá vẫn hiện.
// Email vẫn bị giữ nên không đăng ký lại được bằng email đó.
export async function deleteUser(userId, actorId) {
  await findManagedCustomer(userId, actorId);
  await updateManagedCustomer(userId, { $set: { status: DELETED, deletedAt: new Date() }, $unset: CLEAR_RESET_TOKEN }, { revoke: true });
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
  await findManagedCustomer(userId, actorId, 'Không thể đặt mật khẩu tạm cho chính mình, hãy dùng chức năng đổi mật khẩu');
  const temporaryPassword = generateTemporaryPassword();
  const passwordHash = await hashPassword(temporaryPassword);
  await updateManagedCustomer(userId, { $set: { password: passwordHash }, $unset: CLEAR_RESET_TOKEN }, { revoke: true });
  return { temporaryPassword };
}
