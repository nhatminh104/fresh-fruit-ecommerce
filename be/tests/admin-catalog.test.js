import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

process.env.JWT_SECRET = 'fresh-fruit-test-secret';
process.env.SEED_PASSWORD_SALT = 'fresh-fruit-test-salt';

const { default: app } = await import('../src/app.js');
import Category from '../src/modules/categories/category.model.js';
import Product from '../src/modules/products/product.model.js';
import Voucher from '../src/modules/vouchers/voucher.model.js';
import User from '../src/modules/users/user.model.js';
import AuthSession from '../src/modules/auth/auth.model.js';
import { testDatabaseUri } from './helpers/db.js';
import { startTestServer, createUserWithToken } from './helpers/http.js';

let api;
let adminToken;

before(async () => {
  await mongoose.connect(testDatabaseUri('fresh-fruit-test-admin'));
  api = await startTestServer(app);
});

after(async () => {
  await api.close();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await Promise.all([Category.deleteMany({}), Product.deleteMany({}), Voucher.deleteMany({}), User.deleteMany({}), AuthSession.deleteMany({})]);
  ({ token: adminToken } = await createUserWithToken('admin'));
});

async function seedCatalog() {
  const category = await Category.create({ name: 'Trái cây', slug: 'trai-cay', image: 'https://img/cat.jpg' });
  const product = await Product.create({
    name: 'Táo Envy', slug: 'tao-envy', category: category._id, price: 90000, originalPrice: 120000,
    unit: 'kg', origin: 'New Zealand', stock: 10, images: ['https://img/1.jpg', 'https://img/2.jpg'], isFeatured: true
  });
  const voucher = await Voucher.create({
    code: 'GIAM10', discountType: 'percent', discountValue: 10, maxDiscount: 50000, usageLimit: 100,
    startDate: new Date(Date.now() - 86400000), endDate: new Date(Date.now() + 86400000)
  });
  return { category, product, voucher };
}

test('admin lấy chi tiết sản phẩm, danh mục, voucher để sửa', async () => {
  const { category, product, voucher } = await seedCatalog();

  const productRes = await api.request('GET', `/admin/products/${product._id}`, { token: adminToken });
  assert.equal(productRes.status, 200);
  assert.deepEqual(productRes.body.data.images, ['https://img/1.jpg', 'https://img/2.jpg']);
  assert.equal(productRes.body.data.isFeatured, true);
  assert.equal(productRes.body.data.category, String(category._id), 'category là id để form chọn được');

  const categoryRes = await api.request('GET', `/admin/categories/${category._id}`, { token: adminToken });
  assert.equal(categoryRes.status, 200);
  assert.equal(categoryRes.body.data.slug, 'trai-cay');

  const voucherRes = await api.request('GET', `/admin/vouchers/${voucher._id}`, { token: adminToken });
  assert.equal(voucherRes.status, 200);
  assert.equal(voucherRes.body.data.code, 'GIAM10');
});

test('chi tiết admin: id sai trả 400, không tồn tại trả 404, khách hàng bị 403', async () => {
  const { token: customerToken } = await createUserWithToken('customer');
  assert.equal((await api.request('GET', '/admin/products/khong-hop-le', { token: adminToken })).status, 400);
  assert.equal((await api.request('GET', `/admin/vouchers/${new mongoose.Types.ObjectId()}`, { token: adminToken })).status, 404);
  assert.equal((await api.request('GET', `/admin/categories/${new mongoose.Types.ObjectId()}`, { token: customerToken })).status, 403);
});

test('sửa một field không làm mất ảnh và cờ nổi bật', async () => {
  const { product } = await seedCatalog();
  const res = await api.request('PATCH', `/admin/products/${product._id}`, { token: adminToken, body: { price: 95000 } });
  assert.equal(res.status, 200);
  const saved = await Product.findById(product._id).lean();
  assert.equal(saved.price, 95000);
  assert.equal(saved.images.length, 2);
  assert.equal(saved.isFeatured, true);
});

test('admin xóa trống được field tùy chọn bằng null hoặc chuỗi rỗng', async () => {
  const { category, product, voucher } = await seedCatalog();

  await api.request('PATCH', `/admin/products/${product._id}`, { token: adminToken, body: { originalPrice: null } });
  assert.equal((await Product.findById(product._id).lean()).originalPrice, undefined);

  const voucherRes = await api.request('PATCH', `/admin/vouchers/${voucher._id}`, { token: adminToken, body: { maxDiscount: null, usageLimit: '' } });
  assert.equal(voucherRes.status, 200);
  const savedVoucher = await Voucher.findById(voucher._id).lean();
  assert.equal(savedVoucher.maxDiscount, undefined);
  assert.equal(savedVoucher.usageLimit, undefined);

  await api.request('PATCH', `/admin/categories/${category._id}`, { token: adminToken, body: { image: '' } });
  assert.equal((await Category.findById(category._id).lean()).image, undefined);
});

test('field bắt buộc không bị xóa trống', async () => {
  const { product } = await seedCatalog();
  const res = await api.request('PATCH', `/admin/products/${product._id}`, { token: adminToken, body: { name: '' } });
  assert.equal(res.status, 400);
  assert.equal((await Product.findById(product._id).lean()).name, 'Táo Envy');
});
