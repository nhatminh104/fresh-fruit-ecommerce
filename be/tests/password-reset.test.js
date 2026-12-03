import test, { before, after, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

process.env.JWT_SECRET = 'fresh-fruit-test-secret';
process.env.SEED_PASSWORD_SALT = 'fresh-fruit-test-salt';

import User from '../src/modules/users/user.model.js';
import AuthSession from '../src/modules/auth/auth.model.js';
import { register, requestPasswordReset, resetPassword, login } from '../src/modules/auth/auth.service.js';
import { testDatabaseUri } from './helpers/db.js';

const originalNodeEnv = process.env.NODE_ENV;

before(async () => {
  await mongoose.connect(testDatabaseUri('fresh-fruit-test-reset'));
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), AuthSession.deleteMany({})]);
});

afterEach(() => {
  if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = originalNodeEnv;
});

const account = { fullName: 'Khách Test', email: 'reset@example.com', password: 'Matkhau123', confirmPassword: 'Matkhau123' };

for (const nodeEnv of [undefined, 'production', 'test']) {
  test(`quên mật khẩu không trả reset token khi NODE_ENV=${nodeEnv ?? '(không đặt)'}`, async () => {
    if (nodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = nodeEnv;
    await register(account);

    const response = await requestPasswordReset(account.email);

    assert.equal(response.resetToken, undefined);
    const user = await User.findOne({ email: account.email }).select('+passwordResetTokenHash');
    assert.ok(user.passwordResetTokenHash, 'token vẫn được tạo và lưu dạng hash');
  });
}

test('quên mật khẩu trả reset token khi NODE_ENV=development và token đặt lại được mật khẩu', async () => {
  process.env.NODE_ENV = 'development';
  await register(account);

  const { resetToken } = await requestPasswordReset(account.email);
  assert.match(resetToken, /^[0-9a-f]{64}$/);

  await resetPassword({ token: resetToken, password: 'Matkhaumoi456', confirmPassword: 'Matkhaumoi456' });
  const session = await login({ email: account.email, password: 'Matkhaumoi456' });
  assert.ok(session.accessToken);

  await assert.rejects(
    () => resetPassword({ token: resetToken, password: 'Matkhaukhac789', confirmPassword: 'Matkhaukhac789' }),
    (error) => error.status === 400
  );
});

test('quên mật khẩu với email chưa đăng ký trả cùng phản hồi', async () => {
  process.env.NODE_ENV = 'development';
  const response = await requestPasswordReset('khongco@example.com');
  assert.equal(response.resetToken, undefined);
  assert.ok(response.message);
});
