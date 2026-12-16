import { ApiError } from '../../utils/ApiError.js';

// Trạng thái tài khoản: active (dùng bình thường), blocked (Khóa tài khoản), deleted (Xóa tài khoản, xóa mềm).
export const ACTIVE = 'active';
export const BLOCKED = 'blocked';
export const DELETED = 'deleted';

// Tài khoản chưa bị Admin xóa mềm (GLOSSARY: Xóa tài khoản); dùng làm điều kiện truy vấn.
export const NOT_DELETED = { status: { $ne: DELETED } };

const INACTIVE_MESSAGES = {
  blocked: 'Tài khoản đã bị khóa, vui lòng liên hệ cửa hàng',
  deleted: 'Tài khoản đã bị xóa'
};

// Chỉ tài khoản `active` đăng nhập / dùng phiên được; báo đúng lý do cho tài khoản bị khóa hoặc đã xóa.
export function assertActiveAccount(user) {
  if (user.status !== 'active') throw new ApiError(403, INACTIVE_MESSAGES[user.status] || 'Tài khoản chưa được kích hoạt');
}
