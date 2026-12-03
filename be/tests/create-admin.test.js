import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

process.env.JWT_SECRET = 'fresh-fruit-test-secret';
process.env.SEED_PASSWORD_SALT = 'fresh-fruit-test-salt';

const { default: app } = await import('../src/app.js');
import User from '../src/modules/users/user.model.js';
import { createAdmin } from '../src/modules/users/admin-bootstrap.js';
import { testDatabaseUri } from './helpers/db.js';
import { startTestServer } from './helpers/http.js';

let api;
before(async () => {
  await mongoose.connect(testDatabaseUri('fresh-fruit-test-create-admin'));
  api = await startTestServer(app);
});
after(async () => {
  await api.close();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});
beforeEach(() => User.deleteMany({}));

test('database trống: tạo đúng một admin, đăng nhập được bằng mật khẩu đã đặt', async () => {
  const result = await createAdmin({ email: ' Chu.Cua.Hang@Example.com ', password: 'MatKhau2026', fullName: 'Chủ cửa hàng' });
  assert.deepEqual(result, { status: 'created', email: 'chu.cua.hang@example.com' });
  const users = await User.find().select('+password').lean();
  assert.equal(users.length, 1);
  assert.equal(users[0].role, 'admin');
  assert.equal(users[0].fullName, 'Chủ cửa hàng');
  assert.match(users[0].password, /^scrypt:v1:/, 'lưu mật khẩu đã băm');

  const login = await api.request('POST', '/auth/login', { body: { email: 'chu.cua.hang@example.com', password: 'MatKhau2026' } });
  assert.equal(login.status, 200);
  assert.equal(login.body.data.user.role, 'admin');
});

test('chạy lại với email đã là admin: không đổi mật khẩu', async () => {
  await createAdmin({ email: 'admin@example.com', password: 'MatKhau2026' });
  const before = (await User.findOne({ email: 'admin@example.com' }).select('+password').lean()).password;
  assert.equal((await createAdmin({ email: 'admin@example.com', password: 'KhacHoanToan99' })).status, 'exists');
  const after = (await User.findOne({ email: 'admin@example.com' }).select('+password').lean()).password;
  assert.equal(after, before);
  assert.equal(await User.countDocuments(), 1);
});

test('không nâng quyền tài khoản khách, không nhận mật khẩu yếu hay email sai', async () => {
  await User.create({ fullName: 'Khách', email: 'khach@example.com', password: 'scrypt:v1:x', role: 'customer' });
  await assert.rejects(createAdmin({ email: 'khach@example.com', password: 'MatKhau2026' }), (error) => error.status === 409);
  assert.equal((await User.findOne({ email: 'khach@example.com' }).lean()).role, 'customer');

  await assert.rejects(createAdmin({ email: 'moi@example.com', password: 'ngan' }), /ADMIN_PASSWORD/);
  await assert.rejects(createAdmin({ email: 'moi@example.com' }), /ADMIN_PASSWORD/);
  await assert.rejects(createAdmin({ email: 'khong-phai-email', password: 'MatKhau2026' }), /ADMIN_EMAIL/);
  assert.equal(await User.countDocuments({ role: 'admin' }), 0);
});
