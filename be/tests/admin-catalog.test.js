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
import Review from '../src/modules/reviews/review.model.js';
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
  await Promise.all([Review.deleteMany({}), Category.deleteMany({}), Product.deleteMany({}), Voucher.deleteMany({}), User.deleteMany({}), AuthSession.deleteMany({})]);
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
  const invalid = await api.request('GET', '/admin/products/khong-hop-le', { token: adminToken });
  assert.equal(invalid.status, 400);
  assert.equal(invalid.body.message, 'Mã sản phẩm không hợp lệ');
  const missing = await api.request('GET', `/admin/vouchers/${new mongoose.Types.ObjectId()}`, { token: adminToken });
  assert.equal(missing.status, 404);
  assert.equal(missing.body.message, 'Không tìm thấy voucher');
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

test('duyệt đánh giá: chuỗi "false" không duyệt nhầm, giá trị lạ bị từ chối', async () => {
  const { product } = await seedCatalog();
  const { user } = await createUserWithToken('customer');
  const review = await Review.create({ user: user._id, product: product._id, order: new mongoose.Types.ObjectId(), rating: 4, comment: 'Ngon', isApproved: true });

  const res = await api.request('PATCH', `/admin/reviews/${review._id}`, { token: adminToken, body: { isApproved: 'false' } });
  assert.equal(res.status, 200);
  assert.equal((await Review.findById(review._id).lean()).isApproved, false);

  assert.equal((await api.request('PATCH', `/admin/reviews/${review._id}`, { token: adminToken, body: { isApproved: 'yes' } })).status, 400);
  assert.equal((await api.request('PATCH', `/admin/reviews/${review._id}`, { token: adminToken, body: {} })).status, 400);
});

test('sửa voucher vẫn kiểm tra ngày kết thúc và phần trăm tối đa', async () => {
  const { voucher } = await seedCatalog();
  const pastEnd = new Date(voucher.startDate.getTime() - 86400000).toISOString();
  assert.equal((await api.request('PATCH', `/admin/vouchers/${voucher._id}`, { token: adminToken, body: { endDate: pastEnd } })).status, 400);
  assert.equal((await api.request('PATCH', `/admin/vouchers/${voucher._id}`, { token: adminToken, body: { discountValue: 150 } })).status, 400);

  const fixed = await api.request('PATCH', `/admin/vouchers/${voucher._id}`, { token: adminToken, body: { discountType: 'fixed', discountValue: 150000 } });
  assert.equal(fixed.status, 200, 'giảm cố định được phép lớn hơn 100');
});

test('điều chỉnh tồn kho không gửi ngưỡng thì giữ ngưỡng cũ', async () => {
  const { product } = await seedCatalog();
  await Product.updateOne({ _id: product._id }, { $set: { lowStockAt: 12 } });
  const res = await api.request('PATCH', `/admin/inventory/${product._id}`, { token: adminToken, body: { adjustment: 20 } });
  assert.equal(res.status, 200);
  const saved = await Product.findById(product._id).lean();
  assert.equal(saved.stock, 30);
  assert.equal(saved.lowStockAt, 12);
});

test('điều chỉnh tồn kho là cộng/trừ, không ghi đè phần đơn hàng vừa trừ', async () => {
  const { product } = await seedCatalog();
  // Admin mở màn hình khi tồn 10; trong lúc đó một đơn hàng trừ 3.
  await Product.updateOne({ _id: product._id }, { $inc: { stock: -3 } });
  const res = await api.request('PATCH', `/admin/inventory/${product._id}`, { token: adminToken, body: { adjustment: 5 } });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.quantity, 12, '10 - 3 (đơn hàng) + 5 (nhập)');
});

test('xuất kho quá số đang tồn bị từ chối, tồn kho không âm', async () => {
  const { product } = await seedCatalog();
  const res = await api.request('PATCH', `/admin/inventory/${product._id}`, { token: adminToken, body: { adjustment: -11 } });
  assert.equal(res.status, 409);
  assert.equal((await Product.findById(product._id).lean()).stock, 10);

  const ok = await api.request('PATCH', `/admin/inventory/${product._id}`, { token: adminToken, body: { adjustment: -10 } });
  assert.equal(ok.body.data.quantity, 0);
});

test('điều chỉnh tồn kho: dữ liệu không hợp lệ trả 400', async () => {
  const { product } = await seedCatalog();
  for (const body of [{}, { adjustment: 1.5 }, { adjustment: 'abc' }, { lowStockAt: -1 }]) {
    const res = await api.request('PATCH', `/admin/inventory/${product._id}`, { token: adminToken, body });
    assert.equal(res.status, 400, JSON.stringify(body));
  }
});

test('sửa sản phẩm không được ghi đè tồn kho', async () => {
  const { product } = await seedCatalog();
  const res = await api.request('PATCH', `/admin/products/${product._id}`, { token: adminToken, body: { stock: 99 } });
  assert.equal(res.status, 400);
  assert.equal((await Product.findById(product._id).lean()).stock, 10);
});

test('dashboard và màn hình Tồn kho dùng chung ngưỡng sắp hết hàng', async () => {
  const { category } = await seedCatalog(); // Táo Envy: tồn 10, ngưỡng 5 → đủ hàng
  await Product.create({ name: 'Cam', slug: 'cam', category: category._id, price: 1, unit: 'kg', origin: 'VN', stock: 3 });
  await Product.create({ name: 'Lê', slug: 'le', category: category._id, price: 1, unit: 'kg', origin: 'VN', stock: 8, lowStockAt: 8 });
  await Product.create({ name: 'Ngừng bán', slug: 'ngung-ban', category: category._id, price: 1, unit: 'kg', origin: 'VN', stock: 0, isActive: false });

  const dashboard = await api.request('GET', '/admin/dashboard', { token: adminToken });
  const inventory = await api.request('GET', '/admin/inventory', { token: adminToken });
  const lowInList = inventory.body.data.filter((item) => item.product.isActive && item.quantity <= item.lowStockAt);
  assert.equal(dashboard.body.data.lowStockCount, 2);
  assert.equal(lowInList.length, 2);
});

test('admin đặt mật khẩu tạm: khách đăng nhập được bằng mật khẩu mới, phiên cũ bị thu hồi', async () => {
  const { user: customer, token: customerToken } = await createUserWithToken('customer');

  const res = await api.request('POST', `/admin/users/${customer._id}/temporary-password`, { token: adminToken });
  assert.equal(res.status, 200);
  const { temporaryPassword } = res.body.data;
  assert.match(temporaryPassword, /^(?=.*[a-zA-Z])(?=.*\d)[a-zA-Z\d]{10}$/);

  assert.equal((await api.request('GET', '/auth/me', { token: customerToken })).status, 401, 'phiên cũ bị thu hồi');
  const login = await api.request('POST', '/auth/login', { body: { email: customer.email, password: temporaryPassword } });
  assert.equal(login.status, 200);
});

test('mật khẩu tạm: chỉ cho tài khoản khách, không cho chính mình, khách không gọi được', async () => {
  const { user: admin, token } = await createUserWithToken('admin');
  const { user: otherAdmin } = await createUserWithToken('admin');
  const { user: customer, token: customerToken } = await createUserWithToken('customer');

  assert.equal((await api.request('POST', `/admin/users/${admin._id}/temporary-password`, { token })).status, 400);
  assert.equal((await api.request('POST', `/admin/users/${otherAdmin._id}/temporary-password`, { token })).status, 400);
  assert.equal((await api.request('POST', `/admin/users/${customer._id}/temporary-password`, { token: customerToken })).status, 403);
  assert.equal((await api.request('POST', `/admin/users/${new mongoose.Types.ObjectId()}/temporary-password`, { token })).status, 404);
});

test('đổi trạng thái đơn: giá trị lạ bị validator từ chối trước khi vào service', async () => {
  const res = await api.request('PATCH', `/admin/orders/${new mongoose.Types.ObjectId()}`, { token: adminToken, body: { status: 'xong' } });
  assert.equal(res.status, 400);
  assert.equal(res.body.message, 'Trạng thái đơn hàng không hợp lệ');
});
