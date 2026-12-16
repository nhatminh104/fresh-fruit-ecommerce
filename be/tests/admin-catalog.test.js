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
import Order from '../src/modules/orders/order.model.js';
import Cart from '../src/modules/carts/cart.model.js';
import Wishlist from '../src/modules/wishlists/wishlist.model.js';
import { discountFor } from '../src/modules/orders/pricing.js';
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
  await Promise.all([Order.deleteMany({}), Review.deleteMany({}), Category.deleteMany({}), Product.deleteMany({}), Voucher.deleteMany({}), User.deleteMany({}), AuthSession.deleteMany({})]);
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

test('ẩn đánh giá: chuỗi "false" không ẩn nhầm, giá trị lạ bị từ chối', async () => {
  const { product } = await seedCatalog();
  const { user } = await createUserWithToken('customer');
  const review = await Review.create({ user: user._id, product: product._id, order: new mongoose.Types.ObjectId(), rating: 4, comment: 'Ngon', isHidden: true });

  const res = await api.request('PATCH', `/admin/reviews/${review._id}`, { token: adminToken, body: { isHidden: 'false' } });
  assert.equal(res.status, 200);
  assert.equal((await Review.findById(review._id).lean()).isHidden, false);
  assert.equal((await api.request('PATCH', `/admin/reviews/${review._id}`, { token: adminToken, body: { isHidden: true } })).status, 200);
  assert.equal((await Review.findById(review._id).lean()).isHidden, true);

  assert.equal((await api.request('PATCH', `/admin/reviews/${review._id}`, { token: adminToken, body: { isHidden: 'yes' } })).status, 400);
  assert.equal((await api.request('PATCH', `/admin/reviews/${review._id}`, { token: adminToken, body: {} })).status, 400);
});

test('sửa voucher vẫn kiểm tra ngày kết thúc và phần trăm tối đa', async () => {
  const { voucher } = await seedCatalog();
  const pastEnd = new Date(voucher.startDate.getTime() - 86400000).toISOString();
  assert.equal((await api.request('PATCH', `/admin/vouchers/${voucher._id}`, { token: adminToken, body: { endDate: pastEnd } })).status, 400);
  assert.equal((await api.request('PATCH', `/admin/vouchers/${voucher._id}`, { token: adminToken, body: { discountValue: 150 } })).status, 400);

  const fixed = await api.request('PATCH', `/admin/vouchers/${voucher._id}`, { token: adminToken, body: { discountType: 'fixed', discountValue: 150000, minOrderValue: 150000 } });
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
  assert.equal(res.body.data.stock, 12, '10 - 3 (đơn hàng) + 5 (nhập)');
});

test('xuất kho quá số đang tồn bị từ chối, tồn kho không âm', async () => {
  const { product } = await seedCatalog();
  const res = await api.request('PATCH', `/admin/inventory/${product._id}`, { token: adminToken, body: { adjustment: -11 } });
  assert.equal(res.status, 409);
  assert.equal((await Product.findById(product._id).lean()).stock, 10);

  const ok = await api.request('PATCH', `/admin/inventory/${product._id}`, { token: adminToken, body: { adjustment: -10 } });
  assert.equal(ok.body.data.stock, 0);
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

  // Danh mục ẩn: sản phẩm vẫn bật nhưng đã ngừng bán, không tính là sắp hết.
  const hidden = await Category.create({ name: 'Ẩn', slug: 'an', isActive: false });
  await Product.create({ name: 'Trong danh mục ẩn', slug: 'trong-dm-an', category: hidden._id, price: 1, unit: 'kg', origin: 'VN', stock: 1 });

  const dashboard = await api.request('GET', '/admin/dashboard', { token: adminToken });
  const inventory = await api.request('GET', '/admin/inventory', { token: adminToken });
  const lowInList = inventory.body.data.filter((item) => item.product.sellable && item.stock <= item.lowStockAt);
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

test('sửa/xóa đánh giá: id sai trả 400, không tồn tại trả 404, xóa xong thì mất', async () => {
  const { product } = await seedCatalog();
  const { user } = await createUserWithToken('customer');
  const review = await Review.create({ user: user._id, product: product._id, order: new mongoose.Types.ObjectId(), rating: 5, comment: 'Ngọt' });
  const ghost = new mongoose.Types.ObjectId();

  const badPatch = await api.request('PATCH', '/admin/reviews/khong-hop-le', { token: adminToken, body: { isHidden: true } });
  assert.equal(badPatch.status, 400);
  assert.equal(badPatch.body.message, 'Mã đánh giá không hợp lệ');
  const missingPatch = await api.request('PATCH', `/admin/reviews/${ghost}`, { token: adminToken, body: { isHidden: true } });
  assert.equal(missingPatch.status, 404);
  assert.equal(missingPatch.body.message, 'Không tìm thấy đánh giá');

  const badDelete = await api.request('DELETE', '/admin/reviews/khong-hop-le', { token: adminToken });
  assert.equal(badDelete.status, 400);
  assert.equal(badDelete.body.message, 'Mã đánh giá không hợp lệ');
  const missingDelete = await api.request('DELETE', `/admin/reviews/${ghost}`, { token: adminToken });
  assert.equal(missingDelete.status, 404);
  assert.equal(missingDelete.body.message, 'Không tìm thấy đánh giá');

  assert.equal((await api.request('DELETE', `/admin/reviews/${review._id}`, { token: adminToken })).status, 200);
  assert.equal(await Review.countDocuments({ _id: review._id }), 0);
  assert.equal((await api.request('DELETE', `/admin/reviews/${review._id}`, { token: adminToken })).status, 404);
});

test('xóa sản phẩm, danh mục, voucher chưa dùng: mất hẳn và sản phẩm được gỡ khỏi giỏ hàng, wishlist', async () => {
  const { category, product, voucher } = await seedCatalog();
  const { user } = await createUserWithToken('customer');
  await Cart.create({ user: user._id, items: [{ product: product._id, quantity: 2 }] });
  await Wishlist.create({ user: user._id, products: [product._id] });
  const remove = (path) => api.request('DELETE', `/admin/${path}`, { token: adminToken });

  const blocked = await remove(`categories/${category._id}`);
  assert.equal(blocked.status, 409, 'danh mục còn sản phẩm');
  assert.match(blocked.body.message, /còn sản phẩm/);
  assert.ok(await Category.exists({ _id: category._id }));

  assert.equal((await remove(`products/${product._id}`)).status, 200);
  assert.equal(await Product.exists({ _id: product._id }), null);
  assert.equal((await Cart.findOne({ user: user._id }).lean()).items.length, 0);
  assert.equal((await Wishlist.findOne({ user: user._id }).lean()).products.length, 0);

  assert.equal((await remove(`categories/${category._id}`)).status, 200);
  assert.equal(await Category.exists({ _id: category._id }), null);
  assert.equal((await remove(`vouchers/${voucher._id}`)).status, 200);
  assert.equal(await Voucher.exists({ _id: voucher._id }), null);

  assert.equal((await remove(`products/${product._id}`)).status, 404);
  assert.equal((await remove('products/khong-hop-le')).status, 400);
});

test('xóa danh mục đúng lúc thêm sản phẩm vào đó: không bao giờ còn sản phẩm mồ côi danh mục', async () => {
  for (let i = 0; i < 8; i += 1) {
    const category = await Category.create({ name: `Đua ${i}`, slug: `dua-${i}` });
    const body = { name: `SP ${i}`, slug: `sp-dua-${i}`, category: String(category._id), price: 1000, unit: 'kg', origin: 'VN', stock: 1 };
    const [created, removed] = await Promise.all([
      api.request('POST', '/admin/products', { token: adminToken, body }),
      api.request('DELETE', `/admin/categories/${category._id}`, { token: adminToken })
    ]);
    assert.deepEqual([created.status, removed.status].sort(), created.status === 201 ? [201, 409] : [200, 400]);
    assert.equal(Boolean(await Category.exists({ _id: category._id })), Boolean(await Product.exists({ category: category._id })));
  }
});

test('giỏ còn dòng của sản phẩm đã bị xóa hẳn: mở giỏ là tự gỡ, dòng khác giữ nguyên', async () => {
  const { product } = await seedCatalog();
  const { user, token } = await createUserWithToken('customer');
  await Cart.create({ user: user._id, items: [{ product: new mongoose.Types.ObjectId(), quantity: 1 }, { product: product._id, quantity: 2 }] });
  const res = await api.request('GET', '/carts', { token });
  assert.deepEqual(res.body.data.items.map((item) => [item.product._id, item.quantity]), [[String(product._id), 2]]);
  assert.equal((await Cart.findOne({ user: user._id }).lean()).items.length, 1);
});

test('voucher số tiền cố định không có giảm tối đa: luôn giảm đúng số tiền đã ghi', async () => {
  const body = { code: 'CODINH50', discountType: 'fixed', discountValue: 50000, minOrderValue: 100000, maxDiscount: 10000, startDate: new Date(Date.now() - 86400000).toISOString(), endDate: new Date(Date.now() + 86400000).toISOString() };
  const created = await api.request('POST', '/admin/vouchers', { token: adminToken, body });
  assert.equal(created.status, 201, created.body.message);
  assert.equal(created.body.data.maxDiscount, undefined);
  const updated = await api.request('PATCH', `/admin/vouchers/${created.body.data._id}`, { token: adminToken, body: { maxDiscount: 10000 } });
  assert.equal(updated.body.data.maxDiscount, undefined);
  // Voucher cũ đã lưu mức trần vẫn giảm đủ; voucher phần trăm vẫn bị chặn trần.
  assert.equal(discountFor({ discountType: 'fixed', discountValue: 50000, maxDiscount: 10000 }, 200000), 50000);
  assert.equal(discountFor({ discountType: 'percent', discountValue: 50, maxDiscount: 10000 }, 200000), 10000);
});

test('sản phẩm, voucher đã có trong đơn hàng (kể cả đơn hủy) hoặc có đánh giá: không xóa được (409), dữ liệu giữ nguyên', async () => {
  const { product, voucher } = await seedCatalog();
  const { user } = await createUserWithToken('customer');
  const remove = (path) => api.request('DELETE', `/admin/${path}`, { token: adminToken });
  const cart = await Cart.create({ user: user._id, items: [{ product: product._id, quantity: 1 }] });

  const review = await Review.create({ user: user._id, product: product._id, rating: 5 });
  assert.equal((await remove(`products/${product._id}`)).status, 409);
  await review.deleteOne();

  await Order.collection.insertOne({ orderCode: 'FF-TEST-DEL', status: 'cancelled', voucher: voucher._id, items: [{ product: product._id }] });
  const productRes = await remove(`products/${product._id}`);
  assert.equal(productRes.status, 409);
  assert.match(productRes.body.message, /đơn hàng/);
  assert.equal((await remove(`vouchers/${voucher._id}`)).status, 409);
  assert.ok(await Product.exists({ _id: product._id }));
  assert.ok(await Voucher.exists({ _id: voucher._id }));
  assert.equal((await Cart.findById(cart._id).lean()).items.length, 1, 'giỏ không bị đụng tới');
});

test('phân quyền: khách hàng bị 403, chưa đăng nhập bị 401 trên mọi nhóm route admin', async () => {
  const { token: customerToken } = await createUserWithToken('customer');
  const id = String(new mongoose.Types.ObjectId());
  const routes = [
    ['GET', '/admin/dashboard'],
    ['GET', '/admin/counters'],
    ['GET', '/admin/products'],
    ['POST', '/admin/products'],
    ['PATCH', `/admin/categories/${id}`],
    ['GET', '/admin/orders'],
    ['PATCH', `/admin/orders/${id}`],
    ['GET', '/admin/users'],
    ['POST', `/admin/users/${id}/temporary-password`],
    ['GET', '/admin/reviews'],
    ['DELETE', `/admin/reviews/${id}`],
    ['GET', '/admin/vouchers'],
    ['DELETE', `/admin/vouchers/${id}`],
    ['GET', '/admin/inventory'],
    ['PATCH', `/admin/inventory/${id}`],
  ];
  for (const [method, path] of routes) {
    const body = method === 'GET' ? undefined : {};
    assert.equal((await api.request(method, path, { token: customerToken, body })).status, 403, `${method} ${path} với khách hàng`);
    assert.equal((await api.request(method, path, { body })).status, 401, `${method} ${path} khi chưa đăng nhập`);
  }
});

test('GET /admin/counters trả số đơn chờ xác nhận và số sản phẩm sắp hết hàng', async () => {
  const { category } = await seedCatalog();
  await Product.create([
    { name: 'Ổi', slug: 'oi', category: category._id, price: 30000, unit: 'kg', origin: 'Việt Nam', stock: 2, images: ['https://img/oi.jpg'] },
    { name: 'Nho', slug: 'nho', category: category._id, price: 90000, unit: 'kg', origin: 'Việt Nam', stock: 8, lowStockAt: 10, images: ['https://img/nho.jpg'] },
    { name: 'Lê', slug: 'le', category: category._id, price: 50000, unit: 'kg', origin: 'Việt Nam', stock: 0, isActive: false, images: ['https://img/le.jpg'] },
  ]);
  // Chỉ đếm theo trạng thái, nên chèn thẳng bản ghi tối thiểu (bỏ qua validate của Order).
  await Order.collection.insertMany(['pending', 'pending', 'confirmed', 'cancelled'].map((status, i) => ({ orderCode: `FF-TEST-${i}`, status })));
  const res = await api.request('GET', '/admin/counters', { token: adminToken });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.data, { pendingOrders: 2, lowStockCount: 2, openContacts: 0 }, 'Ổi (2 ≤ 5) và Nho (8 ≤ 10); Lê ngừng bán không tính');
});
