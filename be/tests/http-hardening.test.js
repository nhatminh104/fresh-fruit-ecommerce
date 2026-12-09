import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

process.env.JWT_SECRET = 'fresh-fruit-test-secret';
process.env.SEED_PASSWORD_SALT = 'fresh-fruit-test-salt';
process.env.TRUST_PROXY = '1';

const { default: app } = await import('../src/app.js');
import Category from '../src/modules/categories/category.model.js';
import Product from '../src/modules/products/product.model.js';
import { testDatabaseUri } from './helpers/db.js';
import { createUserWithToken, startTestServer } from './helpers/http.js';

let api;

before(async () => {
  await mongoose.connect(testDatabaseUri('fresh-fruit-test-http'));
  await Product.syncIndexes();
  const category = await Category.create({ name: 'Trái cây', slug: 'trai-cay' });
  await Product.create({ name: 'Táo Envy', slug: 'tao-envy', category: category._id, price: 90000, unit: 'kg', origin: 'NZ', stock: 5 });
  api = await startTestServer(app);
});

after(async () => {
  await api.close();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('query dạng object không thành toán tử MongoDB', async () => {
  const injected = await api.request('GET', '/products?search[$x]=1&category[$ne]=khong-co');
  assert.equal(injected.status, 200);
  assert.equal(injected.body.data.pagination.total, 1, 'tham số object bị bỏ qua, không lọc theo $ne');

  const repeated = await api.request('GET', '/products?search=a&search=b');
  assert.equal(repeated.status, 200);
});

test('lọc sản phẩm theo danh mục và tìm kiếm vẫn hoạt động', async () => {
  const byCategory = await api.request('GET', '/products?category=trai-cay');
  assert.equal(byCategory.body.data.pagination.total, 1);
  const missing = await api.request('GET', '/products?category=khong-co');
  assert.equal(missing.body.data.pagination.total, 0);
  const search = await api.request('GET', '/products?search=Envy');
  assert.equal(search.body.data.pagination.total, 1);
});

test('/health không lộ tên database', async () => {
  const health = await api.request('GET', '/health');
  assert.equal(health.status, 200);
  assert.deepEqual(health.body.database, { status: 'connected' });
});

test('JSON hỏng trả 400 thay vì 500', async () => {
  const response = await fetch(`${api.base}/orders`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"items": [' });
  assert.equal(response.status, 400);
});

test('TRUST_PROXY: rate limit tính theo IP thật từ X-Forwarded-For', async () => {
  const login = (ip) => fetch(`${api.base}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify({ email: 'khong-co@example.com', password: 'Matkhau123' })
  });
  let last;
  for (let i = 0; i < 41; i += 1) last = await login('203.0.113.1');
  assert.equal(last.status, 429);
  const otherUser = await login('203.0.113.2');
  assert.notEqual(otherUser.status, 429);
});

test('admin: id sai trên URL báo lỗi id trước khi kiểm tra dữ liệu gửi lên', async () => {
  const { token } = await createUserWithToken('admin');
  const cases = [
    ['/admin/products/khong-phai-id', { price: 'abc' }, 'Mã sản phẩm không hợp lệ'],
    ['/admin/categories/khong-phai-id', { slug: 'Sai Slug' }, 'Mã danh mục không hợp lệ'],
    ['/admin/orders/khong-phai-id', { status: 'sai' }, 'Mã đơn hàng không hợp lệ'],
    ['/admin/users/khong-phai-id', { role: 'sai' }, 'Mã người dùng không hợp lệ'],
    ['/admin/reviews/khong-phai-id', { isHidden: 'sai' }, 'Mã đánh giá không hợp lệ'],
    ['/admin/contacts/khong-phai-id', { reply: '' }, 'Mã liên hệ không hợp lệ'],
    ['/admin/vouchers/khong-phai-id', { discountType: 'sai' }, 'Mã voucher không hợp lệ'],
    ['/admin/inventory/khong-phai-id', { adjustment: 'abc' }, 'Mã sản phẩm không hợp lệ']
  ];
  for (const [path, body, message] of cases) {
    const response = await api.request('PATCH', path, { token, body });
    assert.equal(response.status, 400, path);
    assert.equal(response.body.message, message, path);
  }
});

test('kiểm tra mã voucher bị giới hạn số lần theo tài khoản, không theo IP', async () => {
  const first = await createUserWithToken('customer');
  const second = await createUserWithToken('customer');
  const quote = (token) => api.request('POST', '/vouchers/quote', { token, body: { code: 'DOMA' } });
  for (let i = 0; i < 30; i += 1) assert.notEqual((await quote(first.token)).status, 429, `lần ${i + 1}`);
  assert.equal((await quote(first.token)).status, 429);
  assert.notEqual((await quote(second.token)).status, 429, 'khách khác cùng IP vẫn kiểm tra được');
});
