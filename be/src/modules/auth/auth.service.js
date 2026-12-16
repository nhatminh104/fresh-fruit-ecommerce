import crypto from 'node:crypto';
import mongoose from 'mongoose';
import User from '../users/user.model.js';
import { toPublicUser } from '../users/user.service.js';
import AuthSession from './auth.model.js';
import { hashPassword, verifyPassword } from '../../utils/password.js';
import { signToken, verifyToken } from '../../utils/token.js';
import { ApiError } from '../../utils/ApiError.js';
import { inTransaction } from '../../utils/transaction.js';
import { ACTIVE, assertActiveAccount } from '../users/user.status.js';

const ACCESS_TOKEN_TTL = Number(process.env.ACCESS_TOKEN_TTL_SECONDS) || 15 * 60;
const REFRESH_TOKEN_TTL = Number(process.env.REFRESH_TOKEN_TTL_SECONDS) || 7 * 24 * 60 * 60;
const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;

const hashToken = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');
const requestMeta = (meta = {}) => ({
  userAgent: meta.userAgent ? String(meta.userAgent).slice(0, 255) : undefined,
  ip: meta.ip ? String(meta.ip).slice(0, 64) : undefined
});

function tokenMatches(storedHash, token) {
  if (typeof storedHash !== 'string') return false;
  const expected = Buffer.from(storedHash, 'hex');
  const actual = Buffer.from(hashToken(token), 'hex');
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

function issueAccessToken(user, sessionId) {
  return signToken({ sub: String(user._id), sid: String(sessionId), role: user.role, type: 'access' }, ACCESS_TOKEN_TTL);
}

async function createSession(user, meta) {
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL * 1000);
  const session = new AuthSession({ user: user._id, refreshTokenHash: 'pending', expiresAt, ...requestMeta(meta) });
  const refreshToken = signToken({ sub: String(user._id), sid: String(session._id), type: 'refresh', jti: crypto.randomUUID() }, REFRESH_TOKEN_TTL);
  session.refreshTokenHash = hashToken(refreshToken);
  await session.save();
  return { session, refreshToken };
}

function authPayload(user, session, refreshToken) {
  return {
    user: toPublicUser(user),
    accessToken: issueAccessToken(user, session._id),
    refreshToken,
    expiresIn: ACCESS_TOKEN_TTL
  };
}

export async function register(payload = {}, meta = {}) {
  const email = String(payload.email || '').trim().toLowerCase();
  const existing = await User.findOne({ email }).select('_id').lean();
  if (existing) throw new ApiError(409, 'Email đã được đăng ký');

  let user;
  try {
    user = await User.create({
      fullName: String(payload.fullName).trim(),
      email,
      password: await hashPassword(payload.password),
      phone: payload.phone ? String(payload.phone).trim() : undefined,
      role: 'customer',
      status: 'active'
    });
  } catch (error) {
    if (error?.code === 11000) throw new ApiError(409, 'Email đã được đăng ký');
    throw error;
  }

  const { session, refreshToken } = await createSession(user, meta);
  return authPayload(user, session, refreshToken);
}

export async function login(payload = {}, meta = {}) {
  const email = String(payload.email || '').trim().toLowerCase();
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await verifyPassword(payload.password, user.password))) {
    throw new ApiError(401, 'Email hoặc mật khẩu không đúng');
  }
  assertActiveAccount(user);
  if (payload.role && payload.role !== user.role) {
    throw new ApiError(403, 'Tài khoản không có quyền truy cập cổng này');
  }

  const { session, refreshToken } = await createSession(user, meta);
  return authPayload(user, session, refreshToken);
}

export async function refreshSession(refreshToken, meta = {}) {
  const payload = verifyToken(refreshToken);
  if (payload.type !== 'refresh' || !mongoose.isValidObjectId(payload.sid) || !mongoose.isValidObjectId(payload.sub)) {
    throw new ApiError(401, 'Mã phiên làm mới không hợp lệ');
  }

  const session = await AuthSession.findOne({
    _id: payload.sid,
    user: payload.sub,
    revokedAt: null,
    expiresAt: { $gt: new Date() }
  });
  if (!session || !tokenMatches(session.refreshTokenHash, refreshToken)) {
    throw new ApiError(401, 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn');
  }

  const user = await User.findById(payload.sub);
  if (!user) throw new ApiError(401, 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn');
  assertActiveAccount(user);

  const remainingSeconds = Math.floor((session.expiresAt.getTime() - Date.now()) / 1000);
  const nextRefreshToken = signToken(
    // jti ngẫu nhiên: hai lần làm mới trong cùng một giây vẫn ra token khác, token cũ bị vô hiệu thật.
    { sub: String(user._id), sid: String(session._id), type: 'refresh', jti: crypto.randomUUID() },
    Math.max(remainingSeconds, 1)
  );
  const rotatedSession = await AuthSession.findOneAndUpdate(
    { _id: session._id, revokedAt: null, refreshTokenHash: hashToken(refreshToken), expiresAt: { $gt: new Date() } },
    { $set: { refreshTokenHash: hashToken(nextRefreshToken), ...requestMeta(meta) } },
    { new: true }
  );
  if (!rotatedSession) throw new ApiError(401, 'Phiên đăng nhập đã được làm mới hoặc đã hết hạn');

  return authPayload(user, rotatedSession, nextRefreshToken);
}

export async function logout(refreshToken) {
  if (!refreshToken) return { loggedOut: true };
  try {
    const payload = verifyToken(refreshToken);
    if (['access', 'refresh'].includes(payload.type) && mongoose.isValidObjectId(payload.sid)) {
      await AuthSession.updateOne(
        { _id: payload.sid, user: payload.sub, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
    }
  } catch {
    // Logout stays idempotent even when the token is already invalid or expired.
  }
  return { loggedOut: true };
}

export async function requestPasswordReset(email) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail, status: 'active' });
  const response = { message: 'Nếu email tồn tại, liên kết đặt lại mật khẩu đã được tạo.' };
  if (!user) return response;

  const token = crypto.randomBytes(32).toString('hex');
  await User.updateOne(
    { _id: user._id },
    {
      $set: {
        passwordResetTokenHash: hashToken(token),
        passwordResetExpiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS)
      }
    }
  );

  // Chưa có dịch vụ email: chỉ khi chạy dev (NODE_ENV=development đặt rõ ràng) mới trả token
  // để test luồng đặt lại. Mọi môi trường khác không bao giờ lộ token.
  if (process.env.NODE_ENV === 'development') {
    response.resetToken = token;
    response.expiresInMinutes = RESET_TOKEN_TTL_MS / 60000;
  }
  return response;
}

// Thu hồi mọi phiên đăng nhập còn hiệu lực của một người dùng (đổi/đặt lại mật khẩu, đăng xuất mọi nơi).
export const revokeSessions = (userId, session = null) =>
  AuthSession.updateMany({ user: userId, revokedAt: null }, { $set: { revokedAt: new Date() } }, { session });

export async function resetPassword(payload = {}) {
  const token = String(payload.token || '').trim();
  const passwordHash = await hashPassword(payload.password);
  await inTransaction(async (session) => {
    // Tiêu thụ token bằng một lệnh có điều kiện trên chính token: hai request cùng token gửi song song chỉ một cái khớp.
    const user = await User.findOneAndUpdate(
      // Chỉ tài khoản đang hoạt động: link gửi trước khi bị khóa/xóa không ghi được mật khẩu mới.
      { passwordResetTokenHash: hashToken(token), passwordResetExpiresAt: { $gt: new Date() }, status: ACTIVE },
      { $set: { password: passwordHash }, $unset: { passwordResetTokenHash: 1, passwordResetExpiresAt: 1 } },
      { session }
    ).select('_id');
    if (!user) throw new ApiError(400, 'Mã đặt lại mật khẩu không hợp lệ hoặc đã hết hạn');
    await revokeSessions(user._id, session);
  });
  return { message: 'Đã đặt lại mật khẩu. Vui lòng đăng nhập lại.' };
}

export async function logoutAll(userId) {
  await revokeSessions(userId);
  return { loggedOut: true };
}

export async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await User.findById(userId).select('+password');
  if (!user) throw new ApiError(404, 'Không tìm thấy người dùng');
  if (!(await verifyPassword(currentPassword, user.password))) {
    throw new ApiError(400, 'Mật khẩu hiện tại không đúng');
  }
  const passwordHash = await hashPassword(newPassword);
  // Đổi mật khẩu và thu hồi phiên cùng một transaction: không thể đổi xong mà phiên cũ vẫn sống.
  await inTransaction(async (session) => {
    await User.updateOne({ _id: user._id }, { $set: { password: passwordHash } }, { session });
    await revokeSessions(user._id, session);
  });
  return { message: 'Đã đổi mật khẩu. Vui lòng đăng nhập lại.' };
}
