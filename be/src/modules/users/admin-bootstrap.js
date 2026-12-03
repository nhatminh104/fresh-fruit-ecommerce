import User from './user.model.js';
import { ApiError } from '../../utils/ApiError.js';
import { hashPassword } from '../../utils/password.js';
import { EMAIL_PATTERN, PASSWORD_PATTERN } from '../auth/auth.validator.js';

// Tạo tài khoản admin đầu tiên cho một database mới (scripts/create-admin.mjs).
// Không bao giờ ghi đè: email đã là admin thì giữ nguyên mật khẩu, email của khách thì từ chối nâng quyền.
export async function createAdmin({ email, password, fullName = 'Quản trị viên' } = {}) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!EMAIL_PATTERN.test(normalizedEmail)) throw new ApiError(400, 'ADMIN_EMAIL không hợp lệ');

  const existing = await User.findOne({ email: normalizedEmail }).lean();
  if (existing?.role === 'admin') return { status: 'exists', email: normalizedEmail };
  if (existing) throw new ApiError(409, `${normalizedEmail} đang là tài khoản khách hàng, không tự nâng quyền admin`);

  if (typeof password !== 'string' || !PASSWORD_PATTERN.test(password)) {
    throw new ApiError(400, 'ADMIN_PASSWORD phải dài 8-128 ký tự, có ít nhất một chữ cái và một chữ số');
  }
  await User.create({ fullName: String(fullName).trim() || 'Quản trị viên', email: normalizedEmail, password: await hashPassword(password), role: 'admin', status: 'active' });
  return { status: 'created', email: normalizedEmail };
}
