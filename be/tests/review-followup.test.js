// Hồi quy cho các lỗi tìm được ở đợt rà soát toàn bộ project (nhánh fix/review-followup).
// Mỗi test gắn với một lỗi cụ thể: bỏ phần sửa tương ứng thì test đó phải đỏ.
import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

process.env.JWT_SECRET = 'fresh-fruit-test-secret';
process.env.SEED_PASSWORD_SALT = 'fresh-fruit-test-salt';

import app from '../src/app.js';
import User from '../src/modules/users/user.model.js';
import Category from '../src/modules/categories/category.model.js';
import Product from '../src/modules/products/product.model.js';
import Order from '../src/modules/orders/order.model.js';
import Payment from '../src/modules/payments/payment.model.js';
import Voucher from '../src/modules/vouchers/voucher.model.js';
import Review from '../src/modules/reviews/review.model.js';
import Address from '../src/modules/addresses/address.model.js';
import Cart from '../src/modules/carts/cart.model.js';
import AuthSession from '../src/modules/auth/auth.model.js';
import { testDatabaseUri } from './helpers/db.js';
import { startTestServer, createUserWithToken } from './helpers/http.js';
import { DAY_MS, flowFixtures, uniqueId, voucherFields } from './helpers/flow.js';
import { autoReceiveShippedOrders } from '../src/modules/orders/order.service.js';
import { createPayment } from '../src/modules/payments/payment.service.js';
import { requestPasswordReset, resetPassword } from '../src/modules/auth/auth.service.js';
import { AUTO_RECEIVE_DAYS, UNPAID_ORDER_TTL_MINUTES } from '../src/config/businessRules.js';
import { shopMonthStart } from '../src/modules/admin/dashboard.service.js';

let api;
let fx;

before(async () => {
  await mongoose.connect(testDatabaseUri('fresh-fruit-followup-test'));
  api = await startTestServer(app);
  fx = flowFixtures(api);
});
after(async () => {
  await api.close();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});
beforeEach(async () => {
  await Promise.all([User, Category, Product, Order, Payment, Voucher, Review, Address, Cart, AuthSession].map((M) => M.deleteMany({})));
});

const asAdmin = () => createUserWithToken('admin');
const ago = (ms) => new Date(Date.now() - ms);

async function issueResetToken(email) {
  const previous = process.env.NODE_ENV;
  try {
    process.env.NODE_ENV = 'development';
    return (await requestPasswordReset(email)).resetToken;
  } finally {
    process.env.NODE_ENV = previous;
  }
}

// Đơn đã giao của khách cho sản phẩm (đủ điều kiện đánh giá).
async function deliveredOrder(shopper, product) {
  const placed = await fx.placeOrder(shopper, product);
  assert.equal(placed.status, 201, placed.body.message);
  await Order.updateOne({ _id: placed.body.data._id }, { $set: { status: 'delivered', paymentStatus: 'paid', deliveredAt: new Date() } });
  return placed.body.data;
}

// ───────────── ĐƠN HÀNG & THANH TOÁN ─────────────
test('thanh toán mock cho đơn đã quá 30 phút: bị từ chối và đơn bị hủy ngay, hoàn tồn kho', async () => {
  const { product } = await fx.catalog({ stock: 5 });
  const shopper = await fx.customer();
  const placed = await fx.placeOrder(shopper, product, { quantity: 2, paymentMethod: 'mock' });
  assert.equal(placed.status, 201, placed.body.message);
  const orderId = placed.body.data._id;
  await Order.collection.updateOne({ _id: new mongoose.Types.ObjectId(orderId) }, { $set: { createdAt: ago((UNPAID_ORDER_TTL_MINUTES + 1) * 60 * 1000) } });

  const res = await api.request('POST', '/payments', { token: shopper.token, body: { orderId, method: 'mock' } });
  assert.equal(res.status, 400);
  assert.match(res.body.message, /quá hạn thanh toán/);
  const order = await Order.findById(orderId).lean();
  assert.equal(order.status, 'cancelled');
  assert.equal(order.paymentStatus, 'pending');
  assert.equal((await Product.findById(product._id).lean()).stock, 5);
  assert.equal(await Payment.countDocuments({ order: orderId, status: 'paid' }), 0);
});

test('thanh toán mock còn hạn: thành công, ghi paidAt; admin giao thì ghi shippedAt', async () => {
  const { product } = await fx.catalog();
  const shopper = await fx.customer();
  const admin = await asAdmin();
  const placed = await fx.placeOrder(shopper, product, { paymentMethod: 'mock' });
  const orderId = placed.body.data._id;
  await createPayment({ userId: shopper.user._id, orderId, method: 'mock' });
  const paid = await Order.findById(orderId).lean();
  assert.equal(paid.status, 'confirmed');
  assert.ok(paid.paidAt instanceof Date);

  assert.deepEqual(await fx.advanceOrder(admin, orderId, ['shipping']), [200]);
  assert.ok((await Order.findById(orderId).lean()).shippedAt instanceof Date);
});

test('cùng idempotency key: cùng nội dung trả lại đơn cũ, đổi phương thức thanh toán hay voucher thì 409', async () => {
  const { product } = await fx.catalog({ price: 200000 });
  const shopper = await fx.customer();
  const voucher = await fx.voucher({ minOrderValue: 100000 });
  const idempotencyKey = `key-${uniqueId()}`;
  const first = await fx.placeOrder(shopper, product, { idempotencyKey });
  assert.equal(first.status, 201, first.body.message);
  assert.equal(first.body.data.requestFingerprint, undefined, 'không lộ dấu vân tay ra ngoài');

  const again = await fx.checkout(shopper, { idempotencyKey });
  assert.equal(again.status, 201);
  assert.equal(again.body.data._id, first.body.data._id);
  assert.equal(again.body.data.requestFingerprint, undefined);

  assert.equal((await fx.checkout(shopper, { idempotencyKey, paymentMethod: 'mock' })).status, 409);
  assert.equal((await fx.checkout(shopper, { idempotencyKey, voucherCode: voucher.code })).status, 409);
  assert.equal(await Order.countDocuments({ user: shopper.user._id }), 1);
});

test('đơn đang giao quá 7 ngày không phản hồi thì tự Đã nhận hàng (COD ghi nhận đã thanh toán); chưa đủ 7 ngày thì giữ nguyên', async () => {
  const { product } = await fx.catalog();
  const shopper = await fx.customer();
  const old = await fx.placeOrder(shopper, product);
  const recent = await fx.placeOrder(shopper, product);
  const legacy = await fx.placeOrder(shopper, product);
  const daysAgo = (days) => ago(days * DAY_MS);
  await Order.updateOne({ _id: old.body.data._id }, { $set: { status: 'shipping', shippedAt: daysAgo(AUTO_RECEIVE_DAYS + 1) } });
  await Order.updateOne({ _id: recent.body.data._id }, { $set: { status: 'shipping', shippedAt: daysAgo(AUTO_RECEIVE_DAYS - 1) } });
  // Đơn cũ chưa có shippedAt: tính từ lần cập nhật cuối.
  await Order.collection.updateOne({ _id: new mongoose.Types.ObjectId(legacy.body.data._id) }, { $set: { status: 'shipping', updatedAt: daysAgo(AUTO_RECEIVE_DAYS + 2) } });

  assert.equal(await autoReceiveShippedOrders(), 2);
  const [oldAfter, recentAfter, legacyAfter] = await Promise.all([old, recent, legacy].map((o) => Order.findById(o.body.data._id).lean()));
  assert.equal(oldAfter.status, 'delivered');
  assert.equal(oldAfter.paymentStatus, 'paid');
  assert.ok(oldAfter.paidAt instanceof Date);
  assert.equal((await Payment.findOne({ order: oldAfter._id }).lean()).status, 'paid');
  assert.equal(recentAfter.status, 'shipping');
  assert.equal(legacyAfter.status, 'delivered');
});

test('Trả hàng đơn mock đã thanh toán: response kèm thông tin hoàn tiền ngay', async () => {
  const { product } = await fx.catalog();
  const shopper = await fx.customer();
  const admin = await asAdmin();
  const placed = await fx.placeOrder(shopper, product, { paymentMethod: 'mock' });
  const orderId = placed.body.data._id;
  await createPayment({ userId: shopper.user._id, orderId, method: 'mock' });
  await fx.advanceOrder(admin, orderId, ['shipping']);
  const res = await api.request('POST', `/orders/${orderId}/return`, { token: shopper.token });
  assert.equal(res.status, 200, res.body.message);
  assert.equal(res.body.data.paymentStatus, 'refunded');
  assert.equal(res.body.data.refund?.amount, placed.body.data.totalAmount);
  assert.ok(res.body.data.refund?.refundedAt);
});

// ───────────── GIỎ HÀNG & VOUCHER ─────────────
test('giỏ vượt tồn kho vì kho vừa giảm: vẫn giảm số lượng được, nhưng không tăng được', async () => {
  const { product } = await fx.catalog({ stock: 20 });
  const shopper = await fx.customer();
  await fx.mustAddToCart(shopper, product, 10);
  await Product.updateOne({ _id: product._id }, { $set: { stock: 3 } });
  const patch = (quantity) => api.request('PATCH', '/carts/items', { token: shopper.token, body: { product: String(product._id), quantity } });

  assert.equal((await patch(9)).status, 200, 'giảm từ 10 xuống 9 (vẫn > tồn kho) phải được');
  assert.equal((await patch(10)).status, 400, 'tăng lại vượt tồn kho thì không');
  assert.equal((await patch(3)).status, 200);
  assert.equal((await patch(4)).status, 400);
  assert.equal((await Cart.findOne({ user: shopper.user._id }).lean()).items[0].quantity, 3);
});

test('voucher: "giảm tối đa" phải ≥ 1 hoặc bỏ trống (bỏ trống = không giới hạn)', async () => {
  const admin = await asAdmin();
  const post = (extra) => api.request('POST', '/admin/vouchers', { token: admin.token, body: voucherFields({ discountType: 'percent', discountValue: 50, minOrderValue: 0, ...extra }) });
  assert.equal((await post({ maxDiscount: 0 })).status, 400);
  assert.equal((await post({ maxDiscount: 1 })).status, 201);
  assert.equal((await post({ maxDiscount: '' })).status, 201);
});

// ───────────── TÀI KHOẢN ─────────────
test('link đặt lại mật khẩu gửi trước khi bị khóa hoặc bị xóa không dùng được nữa', async () => {
  const admin = await asAdmin();
  for (const action of ['block', 'delete']) {
    const shopper = await createUserWithToken('customer');
    const token = await issueResetToken(shopper.user.email);
    assert.ok(token);
    const res = action === 'block'
      ? await api.request('PATCH', `/admin/users/${shopper.user._id}`, { token: admin.token, body: { status: 'blocked' } })
      : await api.request('DELETE', `/admin/users/${shopper.user._id}`, { token: admin.token });
    assert.equal(res.status, 200, res.body.message);
    const before = (await User.findById(shopper.user._id).select('+password').lean()).password;
    await assert.rejects(resetPassword({ token, password: 'Matkhaumoi456' }), /không hợp lệ hoặc đã hết hạn/);
    assert.equal((await User.findById(shopper.user._id).select('+password').lean()).password, before, action);
  }
});

test('đặt lại mật khẩu chỉ cho tài khoản đang hoạt động, kể cả khi token còn trong DB (dữ liệu khóa trước bản sửa)', async () => {
  const shopper = await createUserWithToken('customer');
  const token = await issueResetToken(shopper.user.email);
  // Khóa trực tiếp trong DB (không qua API nên token không bị xóa): điều kiện status trên lệnh ghi vẫn phải chặn.
  await User.updateOne({ _id: shopper.user._id }, { $set: { status: 'blocked' } });
  await assert.rejects(resetPassword({ token, password: 'Matkhaumoi456' }), /không hợp lệ hoặc đã hết hạn/);
});

test('khách gửi phone: null thì số điện thoại bị xóa, không lưu thành chuỗi "null"', async () => {
  const shopper = await createUserWithToken('customer');
  await User.updateOne({ _id: shopper.user._id }, { $set: { phone: '0901234567' } });
  const res = await api.request('PATCH', '/users/me', { token: shopper.token, body: { phone: null } });
  assert.equal(res.status, 200, res.body?.message);
  assert.equal((await User.findById(shopper.user._id).lean()).phone, '');
});

test('đăng ký: mật khẩu xác nhận không khớp thì bị từ chối', async () => {
  const res = await api.request('POST', '/auth/register', { body: { fullName: 'Khách Mới', email: `new-${uniqueId()}@example.com`, password: 'Matkhau123', confirmPassword: 'Matkhau124' } });
  assert.equal(res.status, 400);
  assert.equal(res.body.message, 'Mật khẩu xác nhận không khớp');
});

// ───────────── CATALOG & ĐÁNH GIÁ ─────────────
test('đánh giá công khai của sản phẩm: không có đánh giá bị ẩn, có phân trang', async () => {
  const { product } = await fx.catalog();
  const users = await Promise.all([1, 2, 3].map(() => createUserWithToken('customer')));
  await Review.create(users.map((u, i) => ({ user: u.user._id, product: product._id, rating: 5, comment: `c${i}`, isHidden: i === 0 })));

  const page1 = await api.request('GET', `/reviews/product/${product._id}?limit=1`);
  assert.equal(page1.status, 200);
  assert.equal(page1.body.data.items.length, 1);
  assert.deepEqual(page1.body.data.pagination, { page: 1, limit: 1, total: 2, totalPages: 2 });
  const all = await api.request('GET', `/reviews/product/${product._id}`);
  assert.deepEqual(all.body.data.items.map((r) => r.comment).sort(), ['c1', 'c2']);
  assert.equal((await api.request('GET', '/reviews/product/khong-phai-id')).status, 400);
});

test('đánh giá mới nhất ở trang chủ: bỏ sản phẩm ngừng bán và sản phẩm thuộc danh mục đã ẩn', async () => {
  const selling = await fx.catalog();
  const stopped = await fx.catalog();
  const hiddenCategory = await fx.catalog();
  await Product.updateOne({ _id: stopped.product._id }, { $set: { isActive: false } });
  await Category.updateOne({ _id: hiddenCategory.category._id }, { $set: { isActive: false } });
  const author = await createUserWithToken('customer');
  await Review.create([selling, stopped, hiddenCategory].map(({ product }) => ({ user: author.user._id, product: product._id, rating: 4, comment: String(product._id) })));

  const res = await api.request('GET', '/reviews/latest');
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.data.map((r) => r.comment), [String(selling.product._id)]);
});

test('gửi đánh giá: điểm sao phải là số thật (true, [5] bị từ chối)', async () => {
  const { product } = await fx.catalog();
  const shopper = await fx.customer();
  const order = await deliveredOrder(shopper, product);
  for (const rating of [true, [5], '5.0', 0, 6]) {
    const res = await api.request('POST', '/reviews', { token: shopper.token, body: { product: String(product._id), order: order._id, rating } });
    assert.equal(res.status, 400, JSON.stringify(rating));
  }
  const ok = await api.request('POST', '/reviews', { token: shopper.token, body: { product: String(product._id), order: order._id, rating: '5' } });
  assert.equal(ok.status, 201, ok.body.message);
  assert.equal(ok.body.data.rating, 5);
});

test('gửi đánh giá trùng cùng lúc: chỉ một đánh giá được tạo', async () => {
  const { product } = await fx.catalog();
  const shopper = await fx.customer();
  const order = await deliveredOrder(shopper, product);
  await Review.init();
  const send = () => api.request('POST', '/reviews', { token: shopper.token, body: { product: String(product._id), order: order._id, rating: 4 } });
  const results = await Promise.all([send(), send(), send()]);
  assert.equal(results.filter((r) => r.status === 201).length, 1);
  assert.ok(results.filter((r) => r.status !== 201).every((r) => r.status === 409));
  assert.equal(await Review.countDocuments({ user: shopper.user._id, product: product._id }), 1);
});

test('gửi đánh giá kèm đơn đã giao của khách khác: bị từ chối', async () => {
  const { product } = await fx.catalog();
  const owner = await fx.customer();
  const stranger = await fx.customer();
  const order = await deliveredOrder(owner, product);
  const res = await api.request('POST', '/reviews', { token: stranger.token, body: { product: String(product._id), order: order._id, rating: 5 } });
  assert.equal(res.status, 403);
  assert.equal(await Review.countDocuments(), 0);
});

test('danh sách sản phẩm: page/limit không phải số nguyên được làm tròn hoặc về mặc định', async () => {
  for (let i = 0; i < 3; i += 1) await fx.catalog();
  const get = (qs) => api.request('GET', `/products?${qs}`);
  const fractional = await get('page=1.5&limit=2.7');
  assert.deepEqual(fractional.body.data.pagination, { page: 1, limit: 2, total: 3, totalPages: 2 });
  const infinite = await get('page=Infinity&limit=Infinity');
  assert.equal(infinite.body.data.pagination.page, 1);
  assert.equal(infinite.body.data.pagination.limit, 12);
});

// ───────────── DASHBOARD ─────────────
test('dashboard và badge: bỏ sản phẩm thuộc danh mục đã ẩn, bỏ đơn mock chưa trả tiền khỏi "chờ xác nhận"', async () => {
  const admin = await asAdmin();
  const visible = await fx.catalog({ stock: 2 });
  const hidden = await fx.catalog({ stock: 1 });
  await Category.updateOne({ _id: hidden.category._id }, { $set: { isActive: false } });
  const shopper = await fx.customer();
  await fx.placeOrder(shopper, visible.product, { paymentMethod: 'cod' });
  await fx.placeOrder(shopper, visible.product, { paymentMethod: 'mock' });

  const counters = (await api.request('GET', '/admin/counters', { token: admin.token })).body.data;
  assert.equal(counters.pendingOrders, 1);
  assert.equal(counters.lowStockCount, 1);
  const dash = (await api.request('GET', '/admin/dashboard', { token: admin.token })).body.data;
  assert.equal(dash.products, 1);
  assert.equal(dash.pendingOrders, 1);
  assert.equal(dash.lowStockCount, 1);
  assert.deepEqual(dash.lowStockProducts.map((p) => String(p._id)), [String(visible.product._id)]);
});

test('doanh thu tính vào tháng đơn được thanh toán, không phải tháng tạo đơn; sản phẩm ngừng bán có sellable=false', async () => {
  const admin = await asAdmin();
  const { product } = await fx.catalog();
  const shopper = await fx.customer();
  const placed = await fx.placeOrder(shopper, product);
  const createdLastMonth = new Date(shopMonthStart(0).getTime() - DAY_MS);
  await Order.collection.updateOne({ _id: new mongoose.Types.ObjectId(placed.body.data._id) }, { $set: { createdAt: createdLastMonth, status: 'delivered', paymentStatus: 'paid', paidAt: new Date() } });
  await Product.updateOne({ _id: product._id }, { $set: { isActive: false } });

  const dash = (await api.request('GET', '/admin/dashboard', { token: admin.token })).body.data;
  const total = placed.body.data.totalAmount;
  assert.equal(dash.dailyRevenue.reduce((sum, d) => sum + d.total, 0), total, 'đơn trả tiền tháng này phải nằm trong doanh thu từng ngày của tháng này');
  const thisMonth = dash.monthlyRevenue.at(-1);
  assert.equal(thisMonth.total, total);
  assert.equal(dash.topProducts[0].sellable, false);
});

// Đặt cuối file: dùng hết hạn mức đăng nhập theo IP của server test.
test('hết lượt đăng nhập theo IP không chặn làm mới phiên (refresh có hạn mức riêng)', async () => {
  for (let i = 0; i < 41; i += 1) {
    await api.request('POST', '/auth/login', { body: { email: 'khong-ton-tai@example.com', password: 'Matkhau123' } });
  }
  assert.equal((await api.request('POST', '/auth/login', { body: { email: 'khong-ton-tai@example.com', password: 'Matkhau123' } })).status, 429);
  const refresh = await api.request('POST', '/auth/refresh', { body: { refreshToken: 'khong-hop-le' } });
  assert.notEqual(refresh.status, 429);
});
