import User from '../../src/modules/users/user.model.js';
import AuthSession from '../../src/modules/auth/auth.model.js';
import { signToken } from '../../src/utils/token.js';

// Chuỗi duy nhất cho email, slug, mã voucher... trong cùng một lần chạy test.
let sequence = 0;
export const uniqueId = () => `${Date.now().toString(36)}${(sequence += 1)}${Math.random().toString(36).slice(2, 6)}`;

// Mở app trên cổng ngẫu nhiên; trả về hàm gọi API và hàm đóng server.
export async function startTestServer(app) {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const request = async (method, path, { token, body } = {}) => {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: {
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(body !== undefined ? { 'content-type': 'application/json' } : {})
      },
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
    return { status: response.status, body: await response.json().catch(() => null) };
  };
  const close = () => new Promise((resolve) => server.close(resolve));
  return { base, request, close };
}

// Tạo user đang hoạt động kèm phiên đăng nhập và access token hợp lệ.
export async function createUserWithToken(role = 'customer') {
  const unique = uniqueId();
  const user = await User.create({
    fullName: `Test ${role}`,
    email: `${role}-${unique}@example.com`,
    password: 'scrypt:v1:0123456789abcdef0123456789abcdef:' + '0'.repeat(128),
    role,
    status: 'active'
  });
  const session = await AuthSession.create({ user: user._id, refreshTokenHash: `hash-${unique}`, expiresAt: new Date(Date.now() + 86400000) });
  const token = signToken({ sub: String(user._id), sid: String(session._id), role, type: 'access' }, 3600);
  return { user, token };
}
