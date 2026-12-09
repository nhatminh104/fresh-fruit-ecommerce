import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

process.env.JWT_SECRET = 'fresh-fruit-test-secret';
process.env.SEED_PASSWORD_SALT = 'fresh-fruit-test-salt';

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
import { createOrder as createOrderFromCart, cancelOrder, receiveOrder } from '../src/modules/orders/order.service.js';
import { createReview, migrateLegacyApproval } from '../src/modules/reviews/review.service.js';
import { addItem, getCart, updateItem, removeItem } from '../src/modules/carts/cart.service.js';
import { listAddresses, createAddress, updateAddress, deleteAddress } from '../src/modules/addresses/address.service.js';
import { updateOrder, updateUser, createProduct, updateProduct, updateVoucher, dashboard, counters, shopMonthStart } from '../src/modules/admin/admin.service.js';
import { createPayment } from '../src/modules/payments/payment.service.js';
import { updateProfile } from '../src/modules/users/user.service.js';
import { logoutAll, changePassword } from '../src/modules/auth/auth.service.js';
import { hashPassword, verifyPassword } from '../src/utils/password.js';
import { testDatabaseUri } from './helpers/db.js';

// Dùng database riêng để tránh xung đột khi node --test chạy song song nhiều file test.
const MONGODB_URI = testDatabaseUri('fresh-fruit-test-flow');

// Checkout lấy hàng từ giỏ trên server: đặt giỏ rồi tạo đơn.
async function createOrder({ items, shippingAddress, ...input }) {
  if (items) await Cart.findOneAndUpdate({ user: input.user }, { $set: { items } }, { upsert: true });
  if (shippingAddress && !input.addressId) {
    const address = await Address.create({ ...shippingAddress, user: input.user });
    input.addressId = String(address._id);
  }
  return createOrderFromCart(input);
}


const validAddress = {
  recipientName: 'Nguyễn Văn A',
  phone: '0901234567',
  province: 'Thành phố Hồ Chí Minh',
  ward: 'Phường Sài Gòn',
  streetAddress: '1 Nguyễn Huệ'
};

before(async () => {
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(MONGODB_URI);
  }
});

after(async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}), Category.deleteMany({}), Product.deleteMany({}),
    Order.deleteMany({}), Payment.deleteMany({}),
    Voucher.deleteMany({}), Review.deleteMany({}), Address.deleteMany({}),
    Cart.deleteMany({}), AuthSession.deleteMany({})
  ]);
});

async function setupCatalog(stock = 20, price = 40000) {
  const category = await Category.create({ name: 'Trái cây', slug: `cat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}` });
  const product = await Product.create({
    name: 'Táo Envy', slug: `tao-envy-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    category: category._id, price, unit: 'kg', origin: 'Lâm Đồng', stock, soldCount: 0, isActive: true
  });
  return { category, product };
}

async function createUser(role = 'customer') {
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  return User.create({
    fullName: `User ${unique}`, email: `${role}-${unique}@example.com`,
    password: 'scrypt:v1:0123456789abcdef0123456789abcdef:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    role, status: 'active'
  });
}

async function makeOrder(user, product, quantity = 1, extra = {}) {
  return createOrder({
    user: user._id,
    items: [{ product: product._id, quantity }],
    shippingAddress: validAddress,
    paymentMethod: 'cod',
    ...extra
  });
}

// Voucher: percent discount, min order, usage limit, expiry
test('voucher percent discount is capped by maxDiscount and minOrderValue is enforced', async () => {
  const user = await createUser();
  const { product } = await setupCatalog(20, 100000); // subtotal 200k for qty 2
  await Voucher.create({
    code: 'SALE50', discountType: 'percent', discountValue: 50, maxDiscount: 30000,
    minOrderValue: 150000, startDate: new Date(Date.now() - 86400000),
    endDate: new Date(Date.now() + 86400000), isActive: true
  });

  const order = await makeOrder(user, product, 2, { voucherCode: 'sale50' });
  // 50% of 200k = 100k, capped at 30k; total = 200k - 30k + 30k ship = 200k
  assert.equal(order.discountAmount, 30000);
  assert.equal(order.totalAmount, 200000);
});

test('voucher below minOrderValue or expired is rejected and stock untouched', async () => {
  const user = await createUser();
  const { product } = await setupCatalog(20, 10000);
  await Voucher.create({
    code: 'BIGONLY', discountType: 'fixed', discountValue: 5000, minOrderValue: 500000,
    startDate: new Date(Date.now() - 86400000), endDate: new Date(Date.now() + 86400000), isActive: true
  });
  await Voucher.create({
    code: 'OLDCODE', discountType: 'fixed', discountValue: 5000,
    startDate: new Date(Date.now() - 10 * 86400000), endDate: new Date(Date.now() - 86400000), isActive: true
  });

  for (const code of ['BIGONLY', 'OLDCODE', 'NOPE']) {
    await assert.rejects(
      () => makeOrder(user, product, 1, { voucherCode: code }),
      (error) => error.status === 400
    );
  }
  const fresh = await Product.findById(product._id);
  assert.equal(fresh.stock, 20);
  assert.equal(await Order.countDocuments(), 0);
});

test('voucher usageLimit is enforced atomically', async () => {
  const userA = await createUser();
  const userB = await createUser();
  const { product } = await setupCatalog(20, 100000);
  await Voucher.create({
    code: 'ONCE', discountType: 'fixed', discountValue: 10000,
    startDate: new Date(Date.now() - 86400000), endDate: new Date(Date.now() + 86400000),
    usageLimit: 1, usedCount: 0, isActive: true
  });

  await makeOrder(userA, product, 1, { voucherCode: 'ONCE' });
  await assert.rejects(
    () => makeOrder(userB, product, 1, { voucherCode: 'ONCE' }),
    (error) => error.status === 400
  );
  const voucher = await Voucher.findOne({ code: 'ONCE' });
  assert.equal(voucher.usedCount, 1);
});

test('cancelling an order with voucher restores the voucher usage', async () => {
  const user = await createUser();
  const { product } = await setupCatalog(20, 100000);
  const voucher = await Voucher.create({
    code: 'BACK', discountType: 'fixed', discountValue: 10000,
    startDate: new Date(Date.now() - 86400000), endDate: new Date(Date.now() + 86400000), isActive: true
  });

  const order = await makeOrder(user, product, 1, { voucherCode: 'BACK' });
  assert.equal((await Voucher.findById(voucher._id)).usedCount, 1);

  await cancelOrder({ userId: user._id, orderId: order._id });
  assert.equal((await Voucher.findById(voucher._id)).usedCount, 0);
});

// Review eligibility
test('review requires a delivered order containing the product', async () => {
  const user = await createUser();
  const { product } = await setupCatalog(20);
  const order = await makeOrder(user, product, 1);

  // Order is pending -> reject
  await assert.rejects(
    () => createReview({ user: user._id, product: product._id, rating: 5, comment: 'Ngon' }),
    (error) => error.status === 403
  );

  // Mark delivered via admin transition chain
  await Order.updateOne({ _id: order._id }, { $set: { status: 'delivered' } });

  const review = await createReview({ user: user._id, product: product._id, rating: 5, comment: 'Rất ngon' });
  assert.equal(review.isHidden, false, 'đánh giá hiển thị ngay, không chờ duyệt');
  assert.equal(review.order.toString(), order._id.toString());

  // Duplicate review rejected
  await assert.rejects(
    () => createReview({ user: user._id, product: product._id, rating: 4 }),
    (error) => error.status === 409
  );
});

test('đánh giá cũ chưa duyệt bị ẩn, đã duyệt vẫn hiện; chạy lại không đổi gì', async () => {
  const user = await createUser();
  const { product } = await setupCatalog(20);
  const other = await createUser();
  const third = await createUser();
  await Review.collection.insertMany([
    { user: user._id, product: product._id, rating: 5, isApproved: true },
    { user: other._id, product: product._id, rating: 1, isApproved: false },
    { user: third._id, product: product._id, rating: 4 }
  ]);
  assert.equal(await migrateLegacyApproval(), 2);
  const byRating = Object.fromEntries((await Review.collection.find().toArray()).map((r) => [r.rating, r]));
  assert.equal(byRating[5].isHidden, false);
  assert.equal(byRating[1].isHidden, true, 'chưa duyệt thì không tự công khai');
  assert.equal(byRating[4].isHidden, undefined, 'đánh giá mới không đụng tới');
  assert.ok(Object.values(byRating).every((r) => !('isApproved' in r)));
  assert.equal(await migrateLegacyApproval(), 0);
});

test('đơn đã hủy: chỉ đơn khách trả hàng lúc đang giao được đánh giá, đơn hủy trước khi giao thì không', async () => {
  const user = await createUser();
  const { product } = await setupCatalog(20);
  const cancelled = await makeOrder(user, product, 1);
  await Order.updateOne({ _id: cancelled._id }, { $set: { status: 'cancelled', cancelledAt: new Date() } });
  await assert.rejects(
    () => createReview({ user: user._id, product: product._id, order: cancelled._id, rating: 2 }),
    (error) => error.status === 403
  );

  const returned = await makeOrder(user, product, 1);
  await Order.updateOne({ _id: returned._id }, { $set: { status: 'cancelled', cancelledAt: new Date(), returnedAt: new Date() } });
  const review = await createReview({ user: user._id, product: product._id, order: returned._id, rating: 2, comment: 'Dập nhiều' });
  assert.equal(review.order.toString(), returned._id.toString());
});

test('đánh giá từ trang đơn hàng: gắn đúng đơn đã giao, đơn chưa giao bị từ chối', async () => {
  const user = await createUser();
  const { product } = await setupCatalog(20);
  const pendingOrder = await makeOrder(user, product, 1);
  const deliveredOrder = await makeOrder(user, product, 1);
  await Order.updateOne({ _id: deliveredOrder._id }, { $set: { status: 'delivered' } });

  await assert.rejects(
    () => createReview({ user: user._id, product: product._id, order: pendingOrder._id, rating: 5, comment: 'Ngon' }),
    (error) => error.status === 403
  );
  const review = await createReview({ user: user._id, product: product._id, order: deliveredOrder._id, rating: 5, comment: 'Ngon' });
  assert.equal(String(review.order), String(deliveredOrder._id));
});

// Address ownership
test('address update/delete are scoped to the owner and cannot reassign user', async () => {
  const owner = await createUser();
  const other = await createUser();
  const address = await createAddress({ ...validAddress, user: owner._id, isDefault: true });

  // Other user cannot see or mutate it
  assert.equal(await updateAddress(other._id, address._id, { streetAddress: 'Hack' }), null);
  assert.equal(await deleteAddress(other._id, address._id), null);

  // Owner update works; injected `user` field is ignored
  const updated = await updateAddress(owner._id, address._id, { streetAddress: '2 Lê Lợi', user: other._id });
  assert.equal(updated.streetAddress, '2 Lê Lợi');
  assert.equal(String(updated.user), String(owner._id));

  const list = await listAddresses(owner._id);
  assert.equal(list.length, 1);
});

// Cart
test('cart add/update/remove respects stock and ownership', async () => {
  const user = await createUser();
  const { product } = await setupCatalog(3);

  await addItem(user._id, product._id, 2);
  let cart = await getCart(user._id);
  assert.equal(cart.items.length, 1);
  assert.equal(cart.items[0].quantity, 2);

  // Exceed stock
  await assert.rejects(() => addItem(user._id, product._id, 2), (error) => error.status === 400);

  await updateItem(user._id, product._id, 3);
  cart = await getCart(user._id);
  assert.equal(cart.items[0].quantity, 3);

  await removeItem(user._id, product._id);
  cart = await getCart(user._id);
  assert.equal(cart.items.length, 0);

  // Another user's cart is untouched
  const other = await createUser();
  const otherCart = await getCart(other._id);
  assert.equal(otherCart.items.length, 0);
});

// Order status transitions via admin
test('admin order transitions follow allowedTransitions and reject invalid jumps', async () => {
  const user = await createUser();
  const { product } = await setupCatalog(20);
  const order = await makeOrder(user, product, 1);

  // pending -> shipping is invalid
  await assert.rejects(() => updateOrder(order._id, 'shipping'), (error) => error.status === 400);

  let updated = await updateOrder(order._id, 'confirmed');
  assert.equal(updated.status, 'confirmed');

  updated = await updateOrder(order._id, 'shipping');
  assert.equal(updated.status, 'shipping');

  // shipping waits for the customer: admin can neither deliver nor cancel
  await assert.rejects(() => updateOrder(order._id, 'delivered'), (error) => error.status === 400);
  await assert.rejects(() => updateOrder(order._id, 'cancelled'), (error) => error.status === 400);

  // customer confirms receipt -> delivered, COD -> paid
  updated = await receiveOrder({ userId: user._id, orderId: String(order._id) });
  assert.equal(updated.status, 'delivered');
  assert.equal(updated.paymentStatus, 'paid');

  // delivered is terminal
  await assert.rejects(() => updateOrder(order._id, 'cancelled'), (error) => error.status === 400);
});

// Role escalation guard
test('customer profile update cannot change role or status', async () => {
  const user = await createUser('customer');
  const result = await updateProfile(user._id, { fullName: 'Tên Mới', role: 'admin', status: 'blocked' });
  assert.equal(result.role, 'customer');
  assert.equal(result.status, 'active');
  const fresh = await User.findById(user._id);
  assert.equal(fresh.role, 'customer');
  assert.equal(fresh.status, 'active');
});

test('admin cannot change own role or status via updateUser', async () => {
  const admin = await createUser('admin');
  await assert.rejects(
    () => updateUser(admin._id, { role: 'customer' }, admin._id),
    (error) => error.status === 400
  );
  await assert.rejects(
    () => updateUser(admin._id, { status: 'blocked' }, admin._id),
    (error) => error.status === 400
  );
  // Admin vẫn sửa được profile người khác
  const other = await createUser('customer');
  const updated = await updateUser(other._id, { status: 'blocked' }, admin._id);
  assert.equal(updated.status, 'blocked');
});

// Payment retry: failed có thể thử lại, pending idempotent, paid không thể trả lại
test('payment failed can be retried and pending same-method is idempotent', async () => {
  const user = await createUser();
  const { product } = await setupCatalog(20);
  const order = await makeOrder(user, product, 1, { paymentMethod: 'mock' });

  // Giả lập payment failed tồn tại -> retry phải ghi đè thành paid
  await Payment.create({ order: order._id, method: 'mock', status: 'failed', amount: order.totalAmount });
  const retried = await createPayment({ userId: user._id, orderId: order._id, method: 'mock' });
  assert.equal(retried.status, 'paid');
  assert.equal(await Payment.countDocuments({ order: order._id }), 1);
  const freshOrder = await Order.findById(order._id);
  assert.equal(freshOrder.paymentStatus, 'paid');
  assert.equal(freshOrder.status, 'confirmed'); // mock auto-confirm từ pending

  // Paid -> gọi lại phải bị chặn
  await assert.rejects(
    () => createPayment({ userId: user._id, orderId: order._id, method: 'mock' }),
    (error) => error.status === 400
  );
});

test('payment pending same method returns existing (idempotent), different method rejected', async () => {
  const user = await createUser();
  const { product } = await setupCatalog(20);
  const order = await makeOrder(user, product, 1, { paymentMethod: 'cod' });

  const first = await createPayment({ userId: user._id, orderId: order._id, method: 'cod' });
  assert.equal(first.status, 'pending');
  const second = await createPayment({ userId: user._id, orderId: order._id, method: 'cod' });
  assert.equal(String(second._id), String(first._id)); // cùng document, không tạo mới
  assert.equal(await Payment.countDocuments({ order: order._id }), 1);

  await assert.rejects(
    () => createPayment({ userId: user._id, orderId: order._id, method: 'mock' }),
    (error) => error.status === 400 // method không khớp order.paymentMethod
  );
});

// Admin product category guard (id sai định dạng do admin.validator.js chặn trước khi vào service)
test('createProduct/updateProduct reject a category that does not exist', async () => {
  const fakeId = new mongoose.Types.ObjectId();
  await assert.rejects(() => createProduct({ name: 'X', slug: `x-${Date.now()}`, category: fakeId, price: 1000, stock: 1, unit: 'kg', origin: 'Test' }), (e) => e.status === 400);
  const { category, product } = await setupCatalog(5);
  const created = await createProduct({ name: 'Bưởi', slug: `buoi-${Date.now()}`, category: category._id, price: 20000, stock: 3, unit: 'kg', origin: 'Test' });
  assert.equal(String(created.category), String(category._id));
  await assert.rejects(() => updateProduct(product._id, { category: fakeId }), (e) => e.status === 400);
});

// Voucher usageLimit cannot drop below usedCount
test('updateVoucher rejects usageLimit below usedCount', async () => {
  const voucher = await Voucher.create({
    code: `LIM${Date.now()}`, discountType: 'fixed', discountValue: 1000,
    startDate: new Date(Date.now() - 86400000), endDate: new Date(Date.now() + 86400000),
    usageLimit: 5, usedCount: 3, isActive: true
  });
  await assert.rejects(() => updateVoucher(voucher._id, { usageLimit: 2 }), (e) => e.status === 400);
  await assert.rejects(() => updateVoucher(voucher._id, { usageLimit: 0 }), (e) => e.status === 400);
  const ok = await updateVoucher(voucher._id, { usageLimit: 4 });
  assert.equal(ok.usageLimit, 4);
});

// Ngày/tháng theo giờ Việt Nam (UTC+7), dạng YYYY-MM-DD cắt theo độ dài.
const vnKey = (date, length) => new Date(date.getTime() + 7 * 3600_000).toISOString().slice(0, length);
const markPaid = (order) => Order.updateOne({ _id: order._id }, { $set: { paymentStatus: 'paid', status: 'delivered' } });

test('shopMonthStart: đầu tháng theo giờ Việt Nam', () => {
  // 30/11 18:30 UTC = 01:30 ngày 1/12 giờ VN → tháng hiện tại là tháng 12.
  const now = new Date('2026-11-30T18:30:00Z');
  assert.equal(shopMonthStart(0, now).toISOString(), '2026-11-30T17:00:00.000Z');
  assert.equal(shopMonthStart(5, now).toISOString(), '2026-06-30T17:00:00.000Z');
});

test('dashboard nhóm doanh thu theo giờ Việt Nam: đơn 0h–7h ngày mùng 1 vào đúng tháng và ngày', async () => {
  const user = await createUser();
  const { product } = await setupCatalog(50, 100000);
  const order = await makeOrder(user, product, 1);
  await markPaid(order);
  // 01:00 ngày mùng 1 giờ VN — theo UTC vẫn là ngày cuối tháng trước.
  const earlyFirstDay = new Date(shopMonthStart(0).getTime() + 3600_000);
  await Order.collection.updateOne({ _id: order._id }, { $set: { createdAt: earlyFirstDay } });

  const stats = await dashboard();
  const monthKey = vnKey(earlyFirstDay, 7);
  assert.equal(stats.monthlyRevenue.find((m) => m._id === monthKey)?.total, order.totalAmount);
  assert.deepEqual(stats.dailyRevenue.map((d) => d._id), [`${monthKey}-01`]);
});

test('dashboard: totalSold là tổng đã bán của mọi sản phẩm, không chỉ top 5', async () => {
  const user = await createUser();
  const { category } = await setupCatalog();
  for (let i = 0; i < 6; i += 1) {
    const product = await Product.create({ name: `SP ${i}`, slug: `sp-${i}-${Date.now()}`, category: category._id, price: 10000, unit: 'kg', origin: 'VN', stock: 50 });
    await markPaid(await makeOrder(user, product, i === 0 ? 4 : 1));
  }

  const stats = await dashboard();
  assert.equal(stats.topProducts.length, 5);
  assert.equal(stats.totalSold, 9, '4 + 5 × 1');
  assert.equal(stats.topProducts[0].quantity, 4);
});

test('dashboard liệt kê sản phẩm sắp hết hàng; counters khớp dashboard', async () => {
  const user = await createUser();
  const { category } = await setupCatalog(50); // đủ hàng
  for (const [name, slug, stock] of [['Cam', 'cam', 1], ['Lê', 'le', 3], ['Ổi', 'oi', 0]]) {
    await Product.create({ name, slug: `${slug}-${Date.now()}`, category: category._id, price: 1, unit: 'kg', origin: 'VN', stock });
  }
  await Product.create({ name: 'Ngừng bán', slug: `ngung-${Date.now()}`, category: category._id, price: 1, unit: 'kg', origin: 'VN', stock: 0, isActive: false });
  const { product } = await setupCatalog(50);
  await makeOrder(user, product, 1); // chờ xác nhận

  const stats = await dashboard();
  assert.deepEqual(stats.lowStockProducts.map((p) => [p.name, p.stock, p.lowStockAt]), [['Ổi', 0, 5], ['Cam', 1, 5], ['Lê', 3, 5]]);
  assert.deepEqual(await counters(), { pendingOrders: stats.pendingOrders, lowStockCount: stats.lowStockCount, openContacts: 0 });
  assert.deepEqual(await counters(), { pendingOrders: 1, lowStockCount: 3, openContacts: 0 });
});

// Dashboard revenue rules: pending unpaid excluded, delivered/paid included, cancelled excluded
test('dashboard revenue excludes pending unpaid and cancelled orders', async () => {
  const user = await createUser();
  const { product } = await setupCatalog(50, 100000);
  const pendingOrder = await makeOrder(user, product, 1); // pending, cod, unpaid
  const paidOrder = await makeOrder(user, product, 1, { paymentMethod: 'mock' });
  await Payment.create({ order: paidOrder._id, method: 'mock', status: 'paid', amount: paidOrder.totalAmount });
  await Order.updateOne({ _id: paidOrder._id }, { $set: { paymentStatus: 'paid', status: 'confirmed' } });
  const cancelledOrder = await makeOrder(user, product, 1);
  await cancelOrder({ orderId: cancelledOrder._id });

  const stats = await dashboard();
  // Chỉ paidOrder (đã paid) đủ điều kiện doanh thu; pending & cancelled bị loại
  assert.equal(stats.revenue, paidOrder.totalAmount);
  const monthly = stats.monthlyRevenue.find((m) => m._id === vnKey(paidOrder.createdAt, 7));
  assert.ok(monthly, 'tháng của đơn paid phải có trong monthlyRevenue');
  assert.equal(monthly.total, paidOrder.totalAmount);
});

// Dashboard admin: số khách hàng (không gồm admin), đơn chờ xác nhận, ảnh/giá của top sản phẩm, đánh giá mới nhất
test('dashboard returns customers, pending orders, top product image and latest reviews', async () => {
  const user = await createUser();
  await createUser('admin');
  const { product } = await setupCatalog(50, 100000);
  await Product.updateOne({ _id: product._id }, { $set: { images: ['https://img/a.jpg', 'https://img/b.jpg'] } });
  await makeOrder(user, product, 1); // pending
  const delivered = await makeOrder(user, product, 3);
  await Order.updateOne({ _id: delivered._id }, { $set: { status: 'delivered', paymentStatus: 'paid' } });
  await Review.create({ user: user._id, product: product._id, order: delivered._id, rating: 5, comment: 'Ngọt', isHidden: true });

  const stats = await dashboard();
  assert.equal(stats.customers, (await User.countDocuments({ role: 'customer' })));
  assert.ok(stats.users > stats.customers, 'users vẫn đếm cả admin');
  assert.equal(stats.pendingOrders, 1);
  const top = stats.topProducts.find((item) => String(item._id) === String(product._id));
  assert.equal(top.quantity, 3); // chỉ đơn đủ điều kiện doanh thu
  assert.equal(top.image, 'https://img/a.jpg');
  assert.equal(top.price, 100000);
  assert.equal(stats.latestReviews.length, 1);
  assert.equal(stats.latestReviews[0].isHidden, true);
  assert.equal(stats.latestReviews[0].product.name, product.name);
  assert.equal(stats.latestReviews[0].user.fullName, user.fullName);
});

// Auth: logout-all revokes every session; change-password verifies current password and revokes sessions
test('logoutAll revokes all active sessions of the user', async () => {
  const user = await createUser();
  await AuthSession.create([
    { user: user._id, refreshTokenHash: 'h1', expiresAt: new Date(Date.now() + 86400000) },
    { user: user._id, refreshTokenHash: 'h2', expiresAt: new Date(Date.now() + 86400000) }
  ]);
  const other = await createUser();
  await AuthSession.create({ user: other._id, refreshTokenHash: 'h3', expiresAt: new Date(Date.now() + 86400000) });

  await logoutAll(user._id);
  assert.equal(await AuthSession.countDocuments({ user: user._id, revokedAt: null }), 0);
  assert.equal(await AuthSession.countDocuments({ user: other._id, revokedAt: null }), 1); // user khác không bị ảnh hưởng
});

test('changePassword verifies current password, updates hash and revokes sessions', async () => {
  const user = await createUser();
  await User.updateOne({ _id: user._id }, { $set: { password: await hashPassword('OldPass123') } });
  await AuthSession.create({ user: user._id, refreshTokenHash: 'h1', expiresAt: new Date(Date.now() + 86400000) });

  // Sai mật khẩu hiện tại -> 400, session còn nguyên
  await assert.rejects(() => changePassword(user._id, { currentPassword: 'Wrong123', newPassword: 'NewPass123' }), (e) => e.status === 400);
  assert.equal(await AuthSession.countDocuments({ user: user._id, revokedAt: null }), 1);

  const result = await changePassword(user._id, { currentPassword: 'OldPass123', newPassword: 'NewPass123' });
  assert.ok(result.message);
  const fresh = await User.findById(user._id).select('+password');
  assert.equal(await verifyPassword('NewPass123', fresh.password), true);
  assert.equal(await AuthSession.countDocuments({ user: user._id, revokedAt: null }), 0);
});
