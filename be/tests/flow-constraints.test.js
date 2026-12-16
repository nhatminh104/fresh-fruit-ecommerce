// Ràng buộc luồng nghiệp vụ, đánh số theo spec sửa luồng (V = voucher, O = đơn hàng/thanh toán, C = catalog,
// A = tài khoản/địa chỉ/đánh giá; X = bảo mật, phân quyền và race ngoài spec).
// Phần lớn đi qua HTTP như một client gọi thẳng API. Đặt đơn dùng service createOrder (cùng luật với POST /orders)
// để không chạm rate limit theo IP; luật chỉ nằm ở tầng HTTP (validator, middleware) thì gọi API thật.
import test, { before, after, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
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
import Wishlist from '../src/modules/wishlists/wishlist.model.js';
import AuthSession from '../src/modules/auth/auth.model.js';
import Contact from '../src/modules/contacts/contact.model.js';
import { testDatabaseUri } from './helpers/db.js';
import { startTestServer, createUserWithToken } from './helpers/http.js';
import { ADDRESS, DAY_MS, flowFixtures, productFields, uniqueId, voucherFields } from './helpers/flow.js';
import { cancelOrder, expireUnpaidOrders } from '../src/modules/orders/order.service.js';
import { MAX_QUANTITY_PER_ITEM, UNPAID_ORDER_TTL_MINUTES } from '../src/config/businessRules.js';
import { changePassword, requestPasswordReset, resetPassword } from '../src/modules/auth/auth.service.js';
import { hashPassword } from '../src/utils/password.js';
import { signToken } from '../src/utils/token.js';
import { createAddress } from '../src/modules/addresses/address.service.js';

const afterTtl = () => new Date(Date.now() + UNPAID_ORDER_TTL_MINUTES * 60 * 1000 + 1000);
let api;
let fx;

before(async () => {
  await mongoose.connect(testDatabaseUri('fresh-fruit-flow-test'));
  api = await startTestServer(app);
  fx = flowFixtures(api);
});
after(async () => {
  await api.close();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});
beforeEach(async () => {
  await Promise.all([User, Category, Product, Order, Payment, Voucher, Review, Address, Cart, Wishlist, AuthSession, Contact].map((M) => M.deleteMany({})));
});

const asAdmin = () => createUserWithToken('admin');
// Body form voucher admin hợp lệ (voucher cố định cần đơn tối thiểu ≥ mức giảm).
const voucherBody = (extra = {}) => voucherFields({ minOrderValue: 100000, ...extra });

// Lấy mã đặt lại mật khẩu: service chỉ trả mã ra ngoài khi không ở production.
async function issueResetToken(email) {
  const previous = process.env.NODE_ENV;
  try {
    process.env.NODE_ENV = 'development';
    return (await requestPasswordReset(email)).resetToken;
  } finally {
    process.env.NODE_ENV = previous;
  }
}

// ───────────── VOUCHER ─────────────
test('V1 khách vãng lai xem được ưu đãi nhưng không nhận mã; khách đã đăng nhập nhận mã', async () => {
  const offer = await fx.voucher();
  const guest = await api.request('GET', '/vouchers');
  assert.equal(guest.status, 200);
  assert.equal(guest.body.data.length, 1);
  assert.equal(guest.body.data[0].code, undefined);
  const shopper = await fx.customer();
  const member = await api.request('GET', '/vouchers', { token: shopper.token });
  assert.deepEqual(member.body.data.map((v) => v.code), [offer.code]);
});

test('V2 danh sách voucher không lộ usageLimit/usedCount', async () => {
  await fx.voucher({ usageLimit: 100, usedCount: 37 });
  const shopper = await fx.customer();
  const res = await api.request('GET', '/vouchers', { token: shopper.token });
  assert.equal(res.body.data.length, 1);
  assert.ok(!('usageLimit' in res.body.data[0]) && !('usedCount' in res.body.data[0]), JSON.stringify(res.body.data[0]));
});

test('V3a perUserLimit=1: khách chỉ dùng mã cho một đơn, lượt chung còn lại không bị khách đó tiêu hết', async () => {
  const { product } = await fx.catalog();
  const offer = await fx.voucher({ usageLimit: 3, perUserLimit: 1 });
  const shopper = await fx.customer();
  const statuses = [];
  for (let i = 0; i < 3; i += 1) statuses.push((await fx.placeOrder(shopper, product, { voucherCode: offer.code })).status);
  assert.deepEqual(statuses, [201, 400, 400]);
  assert.equal((await Voucher.findById(offer._id).lean()).usedCount, 1);
});

test('V3a2 perUserLimit đếm theo từng khách: khách khác vẫn dùng được mã', async () => {
  const { product } = await fx.catalog();
  const offer = await fx.voucher({ perUserLimit: 1 });
  const [first, second] = [await fx.customer(), await fx.customer()];
  assert.equal((await fx.placeOrder(first, product, { voucherCode: offer.code })).status, 201);
  await fx.mustAddToCart(second, product);
  const quote = await api.request('POST', '/vouchers/quote', { token: second.token, body: { code: offer.code } });
  assert.equal(quote.status, 200, quote.body.message);
  const placed = await fx.checkout(second, { voucherCode: offer.code });
  assert.equal(placed.status, 201, placed.body.message);
  assert.equal((await Voucher.findById(offer._id).lean()).usedCount, 2);
});

test('V3b không đặt perUserLimit: một khách dùng nhiều lần tới khi hết lượt chung', async () => {
  const { product } = await fx.catalog();
  const offer = await fx.voucher({ usageLimit: 2 });
  const shopper = await fx.customer();
  const statuses = [];
  for (let i = 0; i < 3; i += 1) statuses.push((await fx.placeOrder(shopper, product, { voucherCode: offer.code })).status);
  assert.deepEqual(statuses, [201, 201, 400]);
});

test('V3c perUserLimit chỉ đếm đơn chưa hủy: hủy đơn thì khách dùng lại được mã', async () => {
  const { product } = await fx.catalog();
  const offer = await fx.voucher({ perUserLimit: 1 });
  const shopper = await fx.customer();
  const first = await fx.placeOrder(shopper, product, { voucherCode: offer.code });
  assert.equal(first.status, 201);
  assert.equal((await api.request('POST', `/orders/${first.body.data._id}/cancel`, { token: shopper.token })).status, 200);
  const again = await fx.placeOrder(shopper, product, { voucherCode: offer.code });
  assert.equal(again.status, 201, again.body.message);
});

test('V3d kiểm tra voucher (quote) cũng chặn mã khách đã dùng đủ perUserLimit', async () => {
  const { product } = await fx.catalog();
  const offer = await fx.voucher({ perUserLimit: 1 });
  const shopper = await fx.customer();
  assert.equal((await fx.placeOrder(shopper, product, { voucherCode: offer.code })).status, 201);
  await fx.addToCart(shopper, product);
  const quote = await api.request('POST', '/vouchers/quote', { token: shopper.token, body: { code: offer.code } });
  assert.equal(quote.status, 400);
  assert.match(quote.body.message, /đã sử dụng/);
});

test('V3e hủy đơn trả lại lượt chung của voucher, đặt lại được nhiều lần', async () => {
  const { product } = await fx.catalog();
  const offer = await fx.voucher({ usageLimit: 1 });
  const shopper = await fx.customer();
  for (let i = 0; i < 3; i += 1) {
    const placed = await fx.placeOrder(shopper, product, { voucherCode: offer.code });
    assert.equal(placed.status, 201, placed.body.message);
    assert.equal((await api.request('POST', `/orders/${placed.body.data._id}/cancel`, { token: shopper.token })).status, 200);
  }
  assert.equal((await Voucher.findById(offer._id).lean()).usedCount, 0);
});

test('V4 mã riêng không hiện ở trang voucher nhưng ai biết mã vẫn dùng được', async () => {
  const { product } = await fx.catalog();
  const secret = await fx.voucher({ isPublic: false });
  const shopper = await fx.customer();
  const list = await api.request('GET', '/vouchers', { token: shopper.token });
  assert.deepEqual(list.body.data, []);
  const placed = await fx.placeOrder(shopper, product, { voucherCode: secret.code });
  assert.equal(placed.status, 201, placed.body.message);
  assert.equal(placed.body.data.discountAmount, 10000);
});

test('V5a admin không tạo được voucher mức giảm 0đ', async () => {
  const admin = await asAdmin();
  const res = await api.request('POST', '/admin/vouchers', { token: admin.token, body: voucherBody({ discountValue: 0 }) });
  assert.equal(res.status, 400);
  assert.match(res.body.message, /lớn hơn 0/);
});

test('V5b admin không tạo được voucher có ngày kết thúc đã qua', async () => {
  const admin = await asAdmin();
  const res = await api.request('POST', '/admin/vouchers', { token: admin.token, body: voucherBody({ startDate: new Date(Date.now() - 3 * DAY_MS).toISOString(), endDate: new Date(Date.now() - DAY_MS).toISOString() }) });
  assert.equal(res.status, 400);
  assert.match(res.body.message, /đã qua/);
});

test('V5c voucher giảm cố định cần đơn tối thiểu không nhỏ hơn mức giảm (tránh đơn 0đ)', async () => {
  const admin = await asAdmin();
  const bad = await api.request('POST', '/admin/vouchers', { token: admin.token, body: voucherBody({ discountValue: 1000000, minOrderValue: 0 }) });
  assert.equal(bad.status, 400);
  assert.match(bad.body.message, /đơn tối thiểu/);
  const ok = await api.request('POST', '/admin/vouchers', { token: admin.token, body: voucherBody({ discountValue: 1000000, minOrderValue: 1000000 }) });
  assert.equal(ok.status, 201, ok.body.message);
  const percent = await api.request('POST', '/admin/vouchers', { token: admin.token, body: voucherBody({ discountType: 'percent', discountValue: 20, minOrderValue: 0 }) });
  assert.equal(percent.status, 201, `luật chỉ áp voucher cố định: ${percent.body.message}`);
});

test('V5d voucher giảm cố định phải là số nguyên VND', async () => {
  const admin = await asAdmin();
  const bad = await api.request('POST', '/admin/vouchers', { token: admin.token, body: voucherBody({ discountValue: 1000.5 }) });
  assert.equal(bad.status, 400);
  assert.match(bad.body.message, /số nguyên/);
  const ok = await api.request('POST', '/admin/vouchers', { token: admin.token, body: voucherBody({ discountValue: 1000 }) });
  assert.equal(ok.status, 201, ok.body.message);
});

test('V5e voucher cũ chưa đạt luật mới vẫn sửa qua form (gửi lại nguyên mức giảm) và ẩn được; đổi mức giảm thì áp luật', async () => {
  const admin = await asAdmin();
  const legacy = await fx.voucher({ discountType: 'fixed', discountValue: 20000, minOrderValue: 0, usageLimit: 5 });
  const form = { code: legacy.code, discountType: 'fixed', discountValue: 20000, minOrderValue: 0, maxDiscount: null, usageLimit: 8, perUserLimit: null, startDate: legacy.startDate.toISOString(), endDate: new Date(Date.now() + 5 * DAY_MS).toISOString(), isActive: true, isPublic: true };
  const ok = await api.request('PATCH', `/admin/vouchers/${legacy._id}`, { token: admin.token, body: form });
  assert.equal(ok.status, 200, ok.body.message);
  assert.equal(ok.body.data.usageLimit, 8);
  const bad = await api.request('PATCH', `/admin/vouchers/${legacy._id}`, { token: admin.token, body: { ...form, discountValue: 30000 } });
  assert.equal(bad.status, 400);
  assert.match(bad.body.message, /đơn tối thiểu/);
  assert.equal((await Voucher.findById(legacy._id).lean()).discountValue, 20000, 'yêu cầu bị từ chối không ghi gì');
  assert.equal((await api.request('PATCH', `/admin/vouchers/${legacy._id}`, { token: admin.token, body: { isActive: false } })).status, 200);
  assert.equal((await Voucher.findById(legacy._id).lean()).isActive, false);
});

test('V5f voucher đã hết hạn vẫn sửa được (vd. đổi mô tả, ẩn); chỉ tạo mới mới chặn ngày kết thúc đã qua', async () => {
  const admin = await asAdmin();
  const expired = await fx.voucher({ minOrderValue: 100000, startDate: new Date(Date.now() - 3 * DAY_MS), endDate: new Date(Date.now() - DAY_MS) });
  const res = await api.request('PATCH', `/admin/vouchers/${expired._id}`, { token: admin.token, body: { description: 'Đã kết thúc', isActive: false } });
  assert.equal(res.status, 200, res.body.message);
  const saved = await Voucher.findById(expired._id).lean();
  assert.deepEqual([saved.description, saved.isActive], ['Đã kết thúc', false]);
});

test('V6a giỏ có sản phẩm đã ẩn: kiểm tra voucher và đặt đơn cùng từ chối với cùng thông báo', async () => {
  const kept = (await fx.catalog()).product;
  const hidden = (await fx.catalog()).product;
  const offer = await fx.voucher({ minOrderValue: 50000 });
  const shopper = await fx.customer();
  for (const product of [kept, hidden]) await fx.addToCart(shopper, product);
  await Product.updateOne({ _id: hidden._id }, { isActive: false });
  const quote = await api.request('POST', '/vouchers/quote', { token: shopper.token, body: { code: offer.code } });
  const placed = await fx.checkout(shopper, { voucherCode: offer.code });
  assert.equal(quote.status, 400);
  assert.equal(placed.status, 400);
  assert.equal(quote.body.message, placed.body.message);
});

test('V6b cùng một giỏ: số tiền khi kiểm tra voucher đúng bằng đơn tạo ra', async () => {
  const { product } = await fx.catalog({ price: 123457 });
  const offer = await fx.voucher({ discountType: 'percent', discountValue: 7, maxDiscount: 50000, minOrderValue: 0 });
  const shopper = await fx.customer();
  await fx.addToCart(shopper, product, 3);
  const quote = await api.request('POST', '/vouchers/quote', { token: shopper.token, body: { code: offer.code } });
  const placed = await fx.checkout(shopper, { voucherCode: offer.code });
  assert.equal(quote.status, 200, quote.body.message);
  for (const field of ['subtotal', 'discountAmount', 'shippingFee', 'totalAmount']) assert.equal(quote.body.data[field], placed.body.data[field], field);
});

test('V6c chưa đủ đơn tối thiểu thì báo rõ số tiền cần đạt; voucher hết hạn thì không nêu đơn tối thiểu', async () => {
  const { product } = await fx.catalog({ price: 50000 });
  const shopper = await fx.customer();
  const needsMore = await fx.voucher({ minOrderValue: 200000 });
  const expiredWithMinimum = await fx.voucher({ minOrderValue: 200000, endDate: new Date(Date.now() - 1000) });
  await fx.addToCart(shopper, product);
  const below = await api.request('POST', '/vouchers/quote', { token: shopper.token, body: { code: needsMore.code } });
  assert.equal(below.status, 400);
  assert.match(below.body.message, /Đơn tối thiểu để dùng mã này là 200\.000đ/);
  const expired = await api.request('POST', '/vouchers/quote', { token: shopper.token, body: { code: expiredWithMinimum.code } });
  assert.equal(expired.status, 400);
  assert.match(expired.body.message, /không còn khả dụng/);
});

test('V7 khách đã đăng nhập không thấy mã mình đã dùng hết số lần; đơn đã hủy không tính', async () => {
  const { product } = await fx.catalog();
  const limited = await fx.voucher({ perUserLimit: 1 });
  const open = await fx.voucher();
  const shopper = await fx.customer();
  const codes = async () => (await api.request('GET', '/vouchers', { token: shopper.token })).body.data.map((v) => v.code).sort();
  assert.deepEqual(await codes(), [limited.code, open.code].sort());
  const placed = await fx.placeOrder(shopper, product, { voucherCode: limited.code });
  assert.deepEqual(await codes(), [open.code]);
  const other = await fx.customer();
  const otherCodes = (await api.request('GET', '/vouchers', { token: other.token })).body.data.map((v) => v.code).sort();
  assert.deepEqual(otherCodes, [limited.code, open.code].sort(), 'khách khác vẫn thấy mã');
  assert.equal((await api.request('POST', `/orders/${placed.body.data._id}/cancel`, { token: shopper.token })).status, 200);
  assert.deepEqual(await codes(), [limited.code, open.code].sort());
});

// ───────────── ĐƠN HÀNG / THANH TOÁN ─────────────
test('O1 admin không xác nhận được đơn Thanh toán mock chưa trả tiền, chỉ hủy được', async () => {
  const { product } = await fx.catalog();
  const shopper = await fx.customer();
  const admin = await asAdmin();
  const { _id: id } = (await fx.placeOrder(shopper, product, { paymentMethod: 'mock' })).body.data;
  const confirm = await api.request('PATCH', `/admin/orders/${id}`, { token: admin.token, body: { status: 'confirmed' } });
  assert.equal(confirm.status, 400);
  assert.match(confirm.body.message, /chưa được khách trả tiền/);
  assert.equal((await Order.findById(id).lean()).status, 'pending');

  // Dữ liệu cũ: đơn mock chưa trả tiền đã lỡ được xác nhận -> vẫn không giao được.
  await Order.updateOne({ _id: id }, { $set: { status: 'confirmed' } });
  assert.equal((await api.request('PATCH', `/admin/orders/${id}`, { token: admin.token, body: { status: 'shipping' } })).status, 400);
  assert.equal((await api.request('PATCH', `/admin/orders/${id}`, { token: admin.token, body: { status: 'cancelled' } })).status, 200);
});

test('O2 doanh thu chỉ tính đơn đã thanh toán và chưa hủy', async () => {
  const { product } = await fx.catalog({ price: 100000 });
  const shopper = await fx.customer();
  const admin = await asAdmin();
  const paidCod = (await fx.placeOrder(shopper, product)).body.data;
  assert.deepEqual(await fx.advanceOrder(admin, paidCod._id, undefined, shopper), [200, 200, 200]);
  // Dữ liệu cũ: đơn đã giao nhưng chưa ghi nhận tiền; và đơn đã trả tiền rồi bị hủy (hoàn tiền).
  const unpaidDelivered = (await fx.placeOrder(shopper, product)).body.data;
  await Order.updateOne({ _id: unpaidDelivered._id }, { $set: { status: 'delivered' } });
  const refunded = (await fx.placeOrder(shopper, product)).body.data;
  await Order.updateOne({ _id: refunded._id }, { $set: { status: 'cancelled', paymentStatus: 'refunded' } });
  const cancelledPaid = (await fx.placeOrder(shopper, product)).body.data;
  await Order.updateOne({ _id: cancelledPaid._id }, { $set: { status: 'cancelled', paymentStatus: 'paid' } });

  const dashboard = await api.request('GET', '/admin/dashboard', { token: admin.token });
  assert.equal(dashboard.status, 200);
  assert.equal(dashboard.body.data.revenue, paidCod.totalAmount);
});

test('O3 Thanh toán mock chỉ khi đơn còn chờ xác nhận; trả xong đơn sang confirmed và admin xử lý tiếp được', async () => {
  const { product } = await fx.catalog();
  const shopper = await fx.customer();
  const admin = await asAdmin();
  const { _id: id } = (await fx.placeOrder(shopper, product, { paymentMethod: 'mock' })).body.data;

  for (const status of ['confirmed', 'shipping']) {
    await Order.updateOne({ _id: id }, { $set: { status } });
    const late = await api.request('POST', '/payments', { token: shopper.token, body: { orderId: id, method: 'mock' } });
    assert.equal(late.status, 400, status);
    assert.equal((await Order.findById(id).lean()).paymentStatus, 'pending', status);
  }

  await Order.updateOne({ _id: id }, { $set: { status: 'pending' } });
  const pay = await api.request('POST', '/payments', { token: shopper.token, body: { orderId: id, method: 'mock' } });
  assert.equal(pay.status, 201, pay.body.message);
  const paid = await Order.findById(id).lean();
  assert.deepEqual([paid.status, paid.paymentStatus], ['confirmed', 'paid']);
  assert.deepEqual(await fx.advanceOrder(admin, id, ['shipping', 'delivered'], shopper), [200, 200]);
});

test('O4a đơn mock quá hạn chưa trả tiền tự hủy, hoàn kho và trả lượt voucher đúng một lần; đơn đã trả tiền giữ nguyên', async () => {
  const { product } = await fx.catalog({ stock: 10 });
  const offer = await fx.voucher({ usageLimit: 5 });
  const late = await fx.customer();
  const payer = await fx.customer();
  const unpaid = (await fx.placeOrder(late, product, { quantity: 2, paymentMethod: 'mock', voucherCode: offer.code })).body.data;
  const paid = (await fx.placeOrder(payer, product, { quantity: 3, paymentMethod: 'mock' })).body.data;
  assert.equal((await api.request('POST', '/payments', { token: payer.token, body: { orderId: paid._id, method: 'mock' } })).status, 201);
  assert.equal((await Product.findById(product._id).lean()).stock, 5);

  assert.equal(await expireUnpaidOrders(afterTtl()), 1);
  assert.equal((await Order.findById(unpaid._id).lean()).status, 'cancelled');
  assert.equal((await Order.findById(paid._id).lean()).status, 'confirmed');
  assert.equal((await Product.findById(product._id).lean()).stock, 7);
  assert.equal((await Voucher.findById(offer._id).lean()).usedCount, 0);
  assert.equal(await expireUnpaidOrders(afterTtl()), 0, 'chạy lại không hủy/hoàn kho lần nữa');
  assert.equal((await Product.findById(product._id).lean()).stock, 7);
});

test('O4b đơn mock cũ đã lỡ được xác nhận khi chưa trả tiền cũng tự hủy khi quá hạn; đơn chưa quá hạn giữ nguyên', async () => {
  const { product } = await fx.catalog({ stock: 10 });
  const shopper = await fx.customer();
  const order = (await fx.placeOrder(shopper, product, { quantity: 2, paymentMethod: 'mock' })).body.data;
  await Order.updateOne({ _id: order._id }, { $set: { status: 'confirmed' } });
  assert.equal(await expireUnpaidOrders(new Date()), 0);
  assert.equal(await expireUnpaidOrders(afterTtl()), 1);
  assert.equal((await Order.findById(order._id).lean()).status, 'cancelled');
  assert.equal((await Product.findById(product._id).lean()).stock, 10);
});

test('O4c lỗi không phải lỗi nghiệp vụ khi tự hủy được ghi log, đơn khác vẫn được xử lý', async () => {
  const { product } = await fx.catalog({ stock: 10 });
  const shopper = await fx.customer();
  await fx.placeOrder(shopper, product, { paymentMethod: 'mock' });
  await fx.placeOrder(shopper, product, { paymentMethod: 'mock' });
  const logged = mock.method(console, 'error', () => {});
  const broken = mock.method(Order, 'findOneAndUpdate');
  broken.mock.mockImplementationOnce(async () => { throw new Error('mất kết nối giả lập'); });
  try {
    assert.equal(await expireUnpaidOrders(afterTtl()), 1);
  } finally {
    broken.mock.restore();
    logged.mock.restore();
  }
  assert.equal(logged.mock.callCount(), 1);
  assert.match(String(logged.mock.calls[0].arguments[0]), /Tự hủy đơn/);
  assert.deepEqual((await Order.find({ user: shopper.user._id }).lean()).map((o) => o.status).sort(), ['cancelled', 'pending']);
});

test('O4d đơn vừa được thanh toán trong lúc đang hủy (race): không hủy, báo 409', async () => {
  const { product } = await fx.catalog({ stock: 10 });
  const shopper = await fx.customer();
  const { _id: id } = (await fx.placeOrder(shopper, product, { paymentMethod: 'mock' })).body.data;
  const staleUnpaid = await Order.findById(id);
  await Order.updateOne({ _id: id }, { $set: { paymentStatus: 'paid', status: 'confirmed' } });
  // Bước đọc trong transaction thấy bản cũ (chưa trả tiền), như khi thanh toán xong giữa lúc đọc và lúc ghi.
  const stale = mock.method(Order, 'findById', () => ({ session: async () => staleUnpaid }));
  try {
    await assert.rejects(cancelOrder({ userId: String(shopper.user._id), orderId: String(id) }), (error) => error.status === 409);
  } finally {
    stale.mock.restore();
  }
  const order = await Order.findById(id).lean();
  assert.deepEqual([order.status, order.paymentStatus], ['confirmed', 'paid']);
  assert.equal((await Product.findById(product._id).lean()).stock, 9, 'không hoàn kho');
});

test('O5a trần 50 mỗi sản phẩm khi thêm vào giỏ', async () => {
  const { product } = await fx.catalog({ stock: 1000 });
  const shopper = await fx.customer();
  const over = await fx.addToCart(shopper, product, MAX_QUANTITY_PER_ITEM + 1);
  assert.equal(over.status, 400);
  assert.match(over.body.message, /tối đa 50/);
  assert.equal((await fx.addToCart(shopper, product, MAX_QUANTITY_PER_ITEM)).status, 201);
});

test('O5a2 trần 50 mỗi sản phẩm khi sửa số lượng trong giỏ (PATCH)', async () => {
  const { product } = await fx.catalog({ stock: 1000 });
  const shopper = await fx.customer();
  await fx.mustAddToCart(shopper, product, 1);
  const over = await api.request('PATCH', '/carts/items', { token: shopper.token, body: { product: String(product._id), quantity: MAX_QUANTITY_PER_ITEM + 1 } });
  assert.equal(over.status, 400);
  assert.match(over.body.message, /tối đa 50/);
  assert.equal((await Cart.findOne({ user: shopper.user._id }).lean()).items[0].quantity, 1);
  const ok = await api.request('PATCH', '/carts/items', { token: shopper.token, body: { product: String(product._id), quantity: MAX_QUANTITY_PER_ITEM } });
  assert.equal(ok.status, 200, ok.body.message);
  assert.equal((await Cart.findOne({ user: shopper.user._id }).lean()).items[0].quantity, MAX_QUANTITY_PER_ITEM);
});

test('O5b trần 50 mỗi sản phẩm cũng áp khi đặt đơn (giỏ cũ đã vượt trần)', async () => {
  const { product } = await fx.catalog({ stock: 1000 });
  const shopper = await fx.customer();
  await Cart.create({ user: shopper.user._id, items: [{ product: product._id, quantity: MAX_QUANTITY_PER_ITEM + 10 }] });
  const placed = await fx.checkout(shopper, { paymentMethod: 'mock' });
  assert.equal(placed.status, 400);
  assert.match(placed.body.message, /tối đa 50/);
  assert.equal((await Product.findById(product._id).lean()).stock, 1000);
});

test('O6a thêm vào giỏ song song không tạo dòng trùng, đặt đơn đủ số lượng', async () => {
  const { product } = await fx.catalog({ stock: 50 });
  const shopper = await fx.customer();
  const added = await Promise.all([1, 2, 3, 4].map(() => fx.addToCart(shopper, product, 3)));
  assert.deepEqual(added.map((r) => r.status), [201, 201, 201, 201]);
  const cart = await Cart.findOne({ user: shopper.user._id }).lean();
  assert.equal(cart.items.length, 1);
  assert.equal(cart.items[0].quantity, 12);
  const placed = await fx.checkout(shopper);
  assert.equal(placed.body.data.items[0].quantity, 12);
});

test('O6b bấm thêm cùng một sản phẩm mới nhiều lần song song: không báo lỗi oan, cộng đủ tới trần', async () => {
  const { product } = await fx.catalog({ stock: 100 });
  const shopper = await fx.customer();
  const added = await Promise.all(Array.from({ length: 10 }, () => fx.addToCart(shopper, product, 5)));
  assert.deepEqual([...new Set(added.map((r) => r.status))], [201], added.map((r) => `${r.status} ${r.body?.message || ''}`).join(' | '));
  const cart = await Cart.findOne({ user: shopper.user._id }).lean();
  assert.deepEqual(cart.items.map((i) => i.quantity), [MAX_QUANTITY_PER_ITEM]);
  assert.equal((await fx.addToCart(shopper, product, 1)).status, 400);
});

test('O6c checkout gộp các dòng trùng sản phẩm (giỏ cũ) và áp giới hạn trên tổng', async () => {
  const { product } = await fx.catalog({ stock: 100 });
  const shopper = await fx.customer();
  await Cart.create({ user: shopper.user._id, items: [{ product: product._id, quantity: 2 }, { product: product._id, quantity: 3 }] });
  const merged = await fx.checkout(shopper);
  assert.equal(merged.status, 201, merged.body.message);
  assert.deepEqual(merged.body.data.items.map((i) => i.quantity), [5]);
  assert.equal((await Product.findById(product._id).lean()).stock, 95);

  await Cart.updateOne({ user: shopper.user._id }, { $set: { items: [{ product: product._id, quantity: 30 }, { product: product._id, quantity: 30 }] } });
  const capped = await fx.checkout(shopper);
  assert.equal(capped.status, 400);
  assert.match(capped.body.message, /tối đa 50/);
  assert.equal((await Product.findById(product._id).lean()).stock, 95, 'không trừ kho');
});

// ───────────── CATALOG ─────────────
test('C1a ẩn danh mục: sản phẩm biến khỏi danh sách và trang chi tiết, không đặt được', async () => {
  const { category, product } = await fx.catalog();
  const admin = await asAdmin();
  assert.equal((await api.request('PATCH', `/admin/categories/${category._id}`, { token: admin.token, body: { isActive: false } })).status, 200);
  const list = await api.request('GET', '/products');
  assert.equal(list.status, 200);
  assert.ok(!JSON.stringify(list.body).includes(String(product._id)));
  assert.equal((await api.request('GET', `/products/${product._id}`)).status, 404);
  const shopper = await fx.customer();
  assert.equal((await fx.addToCart(shopper, product)).status, 404);
});

test('C1b giỏ có sản phẩm thuộc danh mục vừa ẩn: GET /carts trả sellable=false, checkout báo lỗi và không xóa giỏ', async () => {
  const { category, product } = await fx.catalog();
  const shopper = await fx.customer();
  await fx.addToCart(shopper, product);
  await Category.updateOne({ _id: category._id }, { isActive: false });
  const cart = await api.request('GET', '/carts', { token: shopper.token });
  assert.equal(cart.body.data.items[0].product.sellable, false);
  assert.equal(cart.body.data.items[0].product.isActive, true, 'không ghi đè isActive');
  const placed = await fx.checkout(shopper);
  assert.equal(placed.status, 400);
  assert.match(placed.body.message, /không còn kinh doanh/);
  assert.equal((await Cart.findOne({ user: shopper.user._id }).lean()).items.length, 1);
});

test('C1b2 giỏ có sản phẩm vừa bị tắt (danh mục vẫn bật): GET /carts trả sellable=false', async () => {
  const { product } = await fx.catalog();
  const shopper = await fx.customer();
  await fx.mustAddToCart(shopper, product);
  await Product.updateOne({ _id: product._id }, { isActive: false });
  const cart = await api.request('GET', '/carts', { token: shopper.token });
  assert.equal(cart.body.data.items[0].product.sellable, false);
  assert.equal((await fx.checkout(shopper)).status, 400);
});

test('C1b3 xem danh sách theo danh mục đã ẩn (?category=slug hoặc id) trả rỗng', async () => {
  const { category, product } = await fx.catalog();
  const before = await api.request('GET', `/products?category=${category.slug}`);
  assert.deepEqual(before.body.data.items.map((p) => p._id), [String(product._id)]);
  await Category.updateOne({ _id: category._id }, { isActive: false });
  for (const key of [category.slug, String(category._id)]) {
    const res = await api.request('GET', `/products?category=${key}`);
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.data.items, [], key);
  }
});

test('C1c wishlist không liệt kê và không nhận sản phẩm thuộc danh mục đã ẩn', async () => {
  const { category, product } = await fx.catalog();
  const shopper = await fx.customer();
  assert.equal((await api.request('POST', '/wishlists/items', { token: shopper.token, body: { product: String(product._id) } })).status, 201);
  await Category.updateOne({ _id: category._id }, { isActive: false });
  const list = await api.request('GET', '/wishlists', { token: shopper.token });
  assert.deepEqual(list.body.data.products, []);
  assert.equal((await api.request('POST', '/wishlists/items', { token: shopper.token, body: { product: String(product._id) } })).status, 404);
});

test('C1d không gán sản phẩm vào danh mục đã ẩn; sản phẩm đang nằm trong danh mục đã ẩn vẫn sửa được', async () => {
  const admin = await asAdmin();
  const { category: hiddenCategory, product } = await fx.catalog();
  const { category: otherHidden } = await fx.catalog();
  await Category.updateMany({ _id: { $in: [hiddenCategory._id, otherHidden._id] } }, { isActive: false });

  const create = await api.request('POST', '/admin/products', { token: admin.token, body: productFields(hiddenCategory._id) });
  assert.equal(create.status, 400);
  assert.match(create.body.message, /Danh mục đã bị ẩn/);
  const edit = await api.request('PATCH', `/admin/products/${product._id}`, { token: admin.token, body: { name: 'Tên mới', category: String(hiddenCategory._id) } });
  assert.equal(edit.status, 200, edit.body.message);
  assert.equal((await Product.findById(product._id).lean()).name, 'Tên mới');
  const move = await api.request('PATCH', `/admin/products/${product._id}`, { token: admin.token, body: { category: String(otherHidden._id) } });
  assert.equal(move.status, 400);
  assert.match(move.body.message, /Danh mục đã bị ẩn/);
  assert.equal(String((await Product.findById(product._id).lean()).category), String(hiddenCategory._id), 'không chuyển danh mục');
});

test('C2a giá bán phải là số nguyên VND', async () => {
  const admin = await asAdmin();
  const { category } = await fx.catalog();
  const res = await api.request('POST', '/admin/products', { token: admin.token, body: productFields(category._id, { price: 1000.5 }) });
  assert.equal(res.status, 400);
  assert.match(res.body.message, /Giá bán phải là số nguyên/);
});

test('C2b giá gốc không được thấp hơn giá bán khi tạo sản phẩm', async () => {
  const admin = await asAdmin();
  const { category } = await fx.catalog();
  const res = await api.request('POST', '/admin/products', { token: admin.token, body: productFields(category._id, { price: 1000, originalPrice: 500 }) });
  assert.equal(res.status, 400);
  assert.match(res.body.message, /Giá gốc không được thấp hơn giá bán/);
});

test('C2c sản phẩm cũ có giá gốc < giá bán vẫn bật lại/sửa tên được; đổi giá thì áp luật; xóa trống giá gốc được', async () => {
  const admin = await asAdmin();
  const { product } = await fx.catalog({ price: 100000 });
  await Product.updateOne({ _id: product._id }, { $set: { originalPrice: 80000, isActive: false } });
  const form = { name: 'Táo cũ', price: 100000, originalPrice: 80000, isActive: true };
  const ok = await api.request('PATCH', `/admin/products/${product._id}`, { token: admin.token, body: form });
  assert.equal(ok.status, 200, ok.body.message);
  assert.equal(ok.body.data.isActive, true);
  assert.equal((await api.request('PATCH', `/admin/products/${product._id}`, { token: admin.token, body: { ...form, price: 90000 } })).status, 400);
  const cleared = await api.request('PATCH', `/admin/products/${product._id}`, { token: admin.token, body: { ...form, price: 90000, originalPrice: '' } });
  assert.equal(cleared.status, 200, cleared.body.message);
  assert.equal((await Product.findById(product._id).lean()).originalPrice, undefined);
});

test('C2d migrate:prices chạy thử không ghi; --apply chỉ làm tròn giá, không xóa giá gốc', async () => {
  const { category } = await fx.catalog();
  const { insertedId: fractionalId } = await Product.collection.insertOne({ name: 'Giá lẻ', slug: `gia-le-${uniqueId()}`, category: category._id, price: 12500.6, originalPrice: 15000.4, unit: 'kg', origin: 'VN', stock: 1, isActive: true });
  const { insertedId: invertedId } = await Product.collection.insertOne({ name: 'Giá gốc thấp', slug: `gia-goc-${uniqueId()}`, category: category._id, price: 20000, originalPrice: 15000, unit: 'kg', origin: 'VN', stock: 1, isActive: true });
  const script = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../scripts/migrate-integer-prices.mjs');
  const run = (...args) => promisify(execFile)(process.execPath, [script, ...args], { env: { ...process.env, MONGODB_URI: testDatabaseUri('fresh-fruit-flow-test') } });

  const dryRun = await run();
  assert.match(dryRun.stdout, /1\/\d+ sản phẩm cần làm tròn giá/);
  assert.match(dryRun.stdout, /Giá gốc thấp: giá gốc 15000 thấp hơn giá bán 20000/);
  assert.equal((await Product.findById(fractionalId).lean()).price, 12500.6, 'chạy thử không ghi');

  await run('--apply');
  const rounded = await Product.findById(fractionalId).lean();
  assert.deepEqual([rounded.price, rounded.originalPrice], [12501, 15000]);
  assert.equal((await Product.findById(invertedId).lean()).originalPrice, 15000, 'không xóa giá gốc');
});

test('C3 validator admin trả 400 tiếng Việt cho dữ liệu sai kiểu (không 500), form hợp lệ vẫn qua', async () => {
  const admin = await asAdmin();
  const { category } = await fx.catalog();
  const cases = [
    ['POST', '/admin/products', { name: { a: 1 }, price: 'abc' }, 'Tên sản phẩm'],
    ['POST', '/admin/products', productFields(category._id, { slug: 'Có Dấu' }), 'Slug'],
    ['POST', '/admin/products', productFields('abc'), 'Danh mục'],
    ['POST', '/admin/vouchers', voucherBody({ code: 'A B' }), 'Mã voucher'],
    ['POST', '/admin/vouchers', voucherBody({ discountType: 'free' }), 'Loại giảm giá'],
    ['POST', '/admin/categories', { name: 'Y' }, 'slug'],
    ['PATCH', `/admin/users/${admin.user._id}`, { role: 'superadmin' }, 'vai trò'],
    ['PATCH', `/admin/users/${admin.user._id}`, { status: 'inactive' }, 'Trạng thái tài khoản']
  ];
  for (const [method, url, body, hint] of cases) {
    const res = await api.request(method, url, { token: admin.token, body });
    assert.equal(res.status, 400, `${url}: ${res.status}`);
    assert.ok(res.body.message.includes(hint), res.body.message);
  }
  const ok = await api.request('POST', '/admin/products', { token: admin.token, body: productFields(category._id, { price: '45000', originalPrice: '', images: [], isActive: true, isFeatured: false }) });
  assert.equal(ok.status, 201, ok.body.message);
  assert.equal(ok.body.data.price, 45000);
});

// ───────────── TÀI KHOẢN / ĐỊA CHỈ / ĐÁNH GIÁ ─────────────
test('A1a địa chỉ đầu tiên tự thành mặc định', async () => {
  const account = await createUserWithToken('customer');
  const res = await api.request('POST', '/addresses', { token: account.token, body: ADDRESS });
  assert.equal(res.status, 201);
  assert.equal(res.body.data.isDefault, true);
});

test('A1b xóa địa chỉ mặc định thì địa chỉ còn lại thành mặc định', async () => {
  const shopper = await fx.customer();
  const second = await api.request('POST', '/addresses', { token: shopper.token, body: { ...ADDRESS, streetAddress: '2 Lê Lợi' } });
  assert.equal((await api.request('DELETE', `/addresses/${shopper.addressId}`, { token: shopper.token })).status, 200);
  const list = await api.request('GET', '/addresses', { token: shopper.token });
  assert.deepEqual(list.body.data.map((a) => [a._id, a.isDefault]), [[second.body.data._id, true]]);
});

test('A1c bỏ cờ mặc định thì chuyển cho địa chỉ khác; địa chỉ duy nhất vẫn là mặc định', async () => {
  const shopper = await fx.customer();
  const only = await api.request('PATCH', `/addresses/${shopper.addressId}`, { token: shopper.token, body: { isDefault: false } });
  assert.equal(only.body.data.isDefault, true);
  const second = await api.request('POST', '/addresses', { token: shopper.token, body: { ...ADDRESS, streetAddress: '2 Lê Lợi' } });
  await api.request('PATCH', `/addresses/${shopper.addressId}`, { token: shopper.token, body: { isDefault: false } });
  const defaults = await Address.find({ user: shopper.user._id, isDefault: true }).lean();
  assert.deepEqual(defaults.map((a) => String(a._id)), [second.body.data._id]);
});

test('A1c2 bỏ cờ mặc định của địa chỉ mới nhất: chuyển cho địa chỉ cũ hơn, không giữ lại ở chính nó', async () => {
  const shopper = await fx.customer();
  const newer = (await api.request('POST', '/addresses', { token: shopper.token, body: { ...ADDRESS, streetAddress: '2 Lê Lợi' } })).body.data;
  assert.equal((await api.request('PATCH', `/addresses/${newer._id}`, { token: shopper.token, body: { isDefault: true } })).status, 200);
  const res = await api.request('PATCH', `/addresses/${newer._id}`, { token: shopper.token, body: { isDefault: false } });
  assert.equal(res.body.data.isDefault, false);
  const defaults = await Address.find({ user: shopper.user._id, isDefault: true }).lean();
  assert.deepEqual(defaults.map((a) => String(a._id)), [shopper.addressId]);
});

test('A1d tạo nhiều địa chỉ đầu tiên cùng lúc vẫn chỉ có một địa chỉ mặc định', async () => {
  const { user } = await createUserWithToken('customer');
  await Promise.all([1, 2, 3].map((i) => createAddress({ ...ADDRESS, streetAddress: `${i} Lê Lợi`, user: user._id })));
  assert.equal(await Address.countDocuments({ user: user._id }), 3);
  assert.equal(await Address.countDocuments({ user: user._id, isDefault: true }), 1);
});

test('A2 admin không đổi được vai trò, không khóa/xóa được tài khoản admin khác', async () => {
  const first = await asAdmin();
  const second = await asAdmin();
  const shopper = await createUserWithToken('customer');
  const promote = await api.request('PATCH', `/admin/users/${shopper.user._id}`, { token: first.token, body: { role: 'admin' } });
  assert.equal(promote.status, 400);
  assert.equal(promote.body.message, 'Không thể đổi vai trò tài khoản');
  assert.equal((await User.findById(shopper.user._id).lean()).role, 'customer');

  for (const res of [
    await api.request('PATCH', `/admin/users/${second.user._id}`, { token: first.token, body: { status: 'blocked' } }),
    await api.request('DELETE', `/admin/users/${second.user._id}`, { token: first.token })
  ]) {
    assert.equal(res.status, 400);
    assert.equal(res.body.message, 'Chỉ quản lý được tài khoản khách hàng');
  }
  assert.equal(await User.countDocuments({ role: 'admin', status: 'active' }), 2);
});

test('A2b danh sách người dùng không có chính admin đang đăng nhập và tài khoản đã xóa; xóa mềm chặn đăng nhập, giữ đơn', async () => {
  const admin = await asAdmin();
  const { product } = await fx.catalog();
  const shopper = await fx.customer();
  const placed = (await fx.placeOrder(shopper, product)).body.data;

  const ids = async () => (await api.request('GET', '/admin/users', { token: admin.token })).body.data.map((u) => String(u._id));
  assert.ok(!(await ids()).includes(String(admin.user._id)), 'không thấy chính mình');
  assert.ok((await ids()).includes(String(shopper.user._id)));

  assert.equal((await api.request('DELETE', `/admin/users/${admin.user._id}`, { token: admin.token })).status, 400, 'không tự xóa mình');
  const removed = await api.request('DELETE', `/admin/users/${shopper.user._id}`, { token: admin.token });
  assert.equal(removed.status, 200, removed.body.message);
  assert.ok(!(await ids()).includes(String(shopper.user._id)), 'tài khoản đã xóa biến khỏi danh sách');
  assert.equal((await api.request('GET', '/carts', { token: shopper.token })).status, 401, 'phiên bị thu hồi');
  await User.updateOne({ _id: shopper.user._id }, { $set: { password: await hashPassword('Matkhau123') } });
  const login = await api.request('POST', '/auth/login', { body: { email: shopper.user.email, password: 'Matkhau123' } });
  assert.equal(login.status, 403);
  assert.equal(login.body.message, 'Tài khoản đã bị xóa');
  assert.equal(await Order.countDocuments({ _id: placed._id }), 1, 'đơn hàng vẫn giữ để đối soát');
  assert.equal((await api.request('DELETE', `/admin/users/${shopper.user._id}`, { token: admin.token })).status, 404);
  assert.equal((await api.request('PATCH', `/admin/users/${shopper.user._id}`, { token: admin.token, body: { status: 'active' } })).status, 404, 'không mở khóa lại tài khoản đã xóa');
});

test('A3a một mã đặt lại mật khẩu gửi song song chỉ dùng được một lần', async () => {
  const { user } = await createUserWithToken('customer');
  const resetToken = await issueResetToken(user.email);
  const results = await Promise.allSettled(['Matkhaumoi111', 'Matkhaumoi222', 'Matkhaumoi333'].map((password) => resetPassword({ token: resetToken, password })));
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1, results.map((r) => r.status).join(','));
  assert.ok(results.filter((r) => r.status === 'rejected').every((r) => r.reason.status === 400));
});

test('A3b đặt lại mật khẩu và thu hồi phiên cùng một transaction: thu hồi lỗi thì mật khẩu và mã giữ nguyên', async () => {
  const { user, token } = await createUserWithToken('customer');
  const resetToken = await issueResetToken(user.email);
  const passwordBefore = (await User.findById(user._id).select('+password').lean()).password;
  const failing = mock.method(AuthSession, 'updateMany', async () => { throw new Error('thu hồi phiên thất bại giả lập'); });
  try {
    await assert.rejects(resetPassword({ token: resetToken, password: 'Matkhaumoi111' }));
  } finally {
    failing.mock.restore();
  }
  assert.equal((await User.findById(user._id).select('+password').lean()).password, passwordBefore);
  assert.equal((await api.request('GET', '/carts', { token })).status, 200, 'phiên cũ chưa bị thu hồi');

  await resetPassword({ token: resetToken, password: 'Matkhaumoi111' });
  assert.notEqual((await User.findById(user._id).select('+password').lean()).password, passwordBefore);
  assert.equal((await api.request('GET', '/carts', { token })).status, 401, 'thành công thì phiên cũ bị thu hồi');
});

test('A3c đổi mật khẩu và thu hồi phiên cùng một transaction: thu hồi lỗi thì mật khẩu giữ nguyên', async () => {
  const { user, token } = await createUserWithToken('customer');
  await User.updateOne({ _id: user._id }, { $set: { password: await hashPassword('Matkhaucu111') } });
  const passwordBefore = (await User.findById(user._id).select('+password').lean()).password;
  const failing = mock.method(AuthSession, 'updateMany', async () => { throw new Error('thu hồi phiên thất bại giả lập'); });
  try {
    await assert.rejects(changePassword(user._id, { currentPassword: 'Matkhaucu111', newPassword: 'Matkhaumoi111' }));
  } finally {
    failing.mock.restore();
  }
  assert.equal((await User.findById(user._id).select('+password').lean()).password, passwordBefore);
  assert.equal((await api.request('GET', '/carts', { token })).status, 200, 'phiên cũ chưa bị thu hồi');
});

test('A4a Khách hàng đã nhận hàng vẫn đánh giá được sản phẩm đã ngừng bán', async () => {
  const { product } = await fx.catalog();
  const shopper = await fx.customer();
  const admin = await asAdmin();
  const placed = await fx.placeOrder(shopper, product);
  assert.deepEqual(await fx.advanceOrder(admin, placed.body.data._id, undefined, shopper), [200, 200, 200]);
  await Product.updateOne({ _id: product._id }, { isActive: false });
  const review = await api.request('POST', '/reviews', { token: shopper.token, body: { product: String(product._id), rating: 5, comment: 'Ngon' } });
  assert.equal(review.status, 201, review.body.message);
});

test('A4b chưa nhận hàng thì không đánh giá được; đã đánh giá thì không đánh giá lần hai', async () => {
  const { product } = await fx.catalog();
  const shopper = await fx.customer();
  const admin = await asAdmin();
  const body = { product: String(product._id), rating: 5 };
  const placed = await fx.placeOrder(shopper, product);
  assert.equal((await api.request('POST', '/reviews', { token: shopper.token, body })).status, 403);
  await fx.advanceOrder(admin, placed.body.data._id, undefined, shopper);
  assert.equal((await api.request('POST', '/reviews', { token: shopper.token, body })).status, 201);
  assert.equal((await api.request('POST', '/reviews', { token: shopper.token, body })).status, 409);
  assert.equal(await Review.countDocuments({ user: shopper.user._id }), 1);
});

test('A5 GET /vouchers: tài khoản bị khóa xem như khách vãng lai; token sai/hết hạn trả 401 để client làm mới phiên', async () => {
  await fx.voucher();
  const account = await createUserWithToken('customer');
  await User.updateOne({ _id: account.user._id }, { status: 'blocked' });
  const blocked = await api.request('GET', '/vouchers', { token: account.token });
  assert.equal(blocked.status, 200);
  assert.equal(blocked.body.data.length, 1);
  assert.equal(blocked.body.data[0].code, undefined);
  assert.equal((await api.request('GET', '/vouchers', { token: 'het-han' })).status, 401);
});

test('A6 admin không sửa hồ sơ khách (họ tên, số điện thoại), chỉ Khóa / Mở khóa', async () => {
  const admin = await asAdmin();
  const account = await createUserWithToken('customer');
  await User.updateOne({ _id: account.user._id }, { $set: { phone: '0901234567' } });
  for (const body of [{ phone: '' }, { fullName: 'Tên mới' }, { fullName: 'Tên mới', status: 'blocked' }, {}]) {
    const res = await api.request('PATCH', `/admin/users/${account.user._id}`, { token: admin.token, body });
    assert.equal(res.status, 400, JSON.stringify(body));
  }
  const after = await User.findById(account.user._id).lean();
  assert.equal(after.phone, '0901234567');
  assert.equal(after.status, 'active');
});

// ───────────── BẢO MẬT, PHÂN QUYỀN, RACE (NGOÀI SPEC) ─────────────
test('X1 đặt hàng đồng thời khi tồn kho = 1: chỉ 1 đơn thành công, kho không âm', async () => {
  const { product } = await fx.catalog({ stock: 1 });
  const shoppers = await Promise.all([1, 2, 3, 4].map(() => fx.customer()));
  for (const shopper of shoppers) await fx.addToCart(shopper, product);
  const results = await Promise.all(shoppers.map((shopper) => api.request('POST', '/orders', { token: shopper.token, body: { addressId: shopper.addressId } })));
  assert.equal(results.filter((r) => r.status === 201).length, 1, `status: ${results.map((r) => r.status)}`);
  assert.equal((await Product.findById(product._id).lean()).stock, 0);
});

test('X2 voucher usageLimit=1, 5 khách đặt đồng thời: chỉ 1 đơn được Giảm giá voucher', async () => {
  const { product } = await fx.catalog({ stock: 100 });
  const offer = await fx.voucher({ usageLimit: 1 });
  const shoppers = await Promise.all([1, 2, 3, 4, 5].map(() => fx.customer()));
  for (const shopper of shoppers) await fx.addToCart(shopper, product);
  const results = await Promise.all(shoppers.map((shopper) => api.request('POST', '/orders', { token: shopper.token, body: { addressId: shopper.addressId, voucherCode: offer.code } })));
  assert.equal(results.filter((r) => r.status === 201).length, 1, `status: ${results.map((r) => r.status)}`);
  assert.equal((await Voucher.findById(offer._id).lean()).usedCount, 1);
  assert.equal(await Order.countDocuments({ voucher: offer._id }), 1);
});

test('X3 thanh toán COD qua /payments không đánh dấu đơn là đã thanh toán', async () => {
  const { product } = await fx.catalog();
  const shopper = await fx.customer();
  const { _id: id } = (await fx.placeOrder(shopper, product)).body.data;
  const res = await api.request('POST', '/payments', { token: shopper.token, body: { orderId: id, method: 'cod' } });
  assert.equal(res.status, 201, res.body.message);
  assert.equal(res.body.data.status, 'pending');
  assert.equal((await Order.findById(id).lean()).paymentStatus, 'pending');
});

test('X4 Khách hàng không xem/hủy được đơn của người khác', async () => {
  const { product } = await fx.catalog();
  const owner = await fx.customer();
  const stranger = await fx.customer();
  const { _id: id } = (await fx.placeOrder(owner, product)).body.data;
  assert.equal((await api.request('GET', `/orders/${id}`, { token: stranger.token })).status, 403);
  assert.equal((await api.request('POST', `/orders/${id}/cancel`, { token: stranger.token })).status, 403);
  assert.equal((await Order.findById(id).lean()).status, 'pending');
});

test('X5 ghi chú đơn kiểu object hoặc quá dài bị từ chối 400, không tạo đơn', async () => {
  const { product } = await fx.catalog();
  const shopper = await fx.customer();
  for (const note of [{ $gt: '' }, 'x'.repeat(5000)]) {
    const res = await fx.placeOrderViaApi(shopper, product, { note });
    assert.equal(res.status, 400);
    assert.match(res.body.message, /note không hợp lệ/);
  }
  assert.equal(await Order.countDocuments({ user: shopper.user._id }), 0);
});

test('X6 số lượng không hợp lệ khi thêm vào giỏ bị từ chối', async () => {
  const { product } = await fx.catalog();
  const shopper = await fx.customer();
  for (const quantity of [0, -1, 1.5, '2abc', 1e9, null]) {
    const res = await fx.addToCart(shopper, product, quantity);
    assert.equal(res.status, 400, `quantity=${quantity}`);
    assert.match(res.body.message, /[Ss]ố lượng|tồn kho/, `quantity=${quantity}`);
  }
  assert.equal(await Cart.countDocuments({ user: shopper.user._id, 'items.0': { $exists: true } }), 0);
});

test('X7 không sửa/xóa được địa chỉ của người khác', async () => {
  const owner = await fx.customer();
  const stranger = await fx.customer();
  assert.equal((await api.request('PATCH', `/addresses/${owner.addressId}`, { token: stranger.token, body: { streetAddress: 'Hack' } })).status, 404);
  assert.equal((await api.request('DELETE', `/addresses/${owner.addressId}`, { token: stranger.token })).status, 404);
  assert.equal((await Address.findById(owner.addressId).lean()).streetAddress, ADDRESS.streetAddress);
});

test('X8 Khách hàng không tự nâng quyền qua PATCH /users/me', async () => {
  const shopper = await fx.customer();
  await api.request('PATCH', '/users/me', { token: shopper.token, body: { fullName: 'Hack', role: 'admin', status: 'active', email: 'x@x.com' } });
  const fresh = await User.findById(shopper.user._id).lean();
  assert.equal(fresh.role, 'customer');
  assert.notEqual(fresh.email, 'x@x.com');
});

test('X9 tài khoản bị khóa không dùng được token đang có', async () => {
  const shopper = await fx.customer();
  await User.updateOne({ _id: shopper.user._id }, { status: 'blocked' });
  assert.equal((await api.request('GET', '/carts', { token: shopper.token })).status, 403);
});

test('X10 khách bị admin khóa mất quyền ngay và bị đăng xuất; mở khóa thì đăng nhập lại được, phiên cũ không sống lại', async () => {
  const actor = await asAdmin();
  const shopper = await createUserWithToken('customer');
  assert.equal((await api.request('PATCH', `/admin/users/${shopper.user._id}`, { token: actor.token, body: { status: 'blocked' } })).status, 200);
  assert.equal(await AuthSession.countDocuments({ user: shopper.user._id, revokedAt: null }), 0, 'khóa phải thu hồi mọi phiên');
  assert.equal((await api.request('GET', '/carts', { token: shopper.token })).status, 401);
  assert.equal((await api.request('PATCH', `/admin/users/${shopper.user._id}`, { token: actor.token, body: { status: 'active' } })).status, 200);
  // Mở khóa không làm sống lại phiên cũ (kể cả của người đã chiếm tài khoản): phải đăng nhập lại.
  assert.equal((await api.request('GET', '/carts', { token: shopper.token })).status, 401);
  const session = await AuthSession.create({ user: shopper.user._id, refreshTokenHash: `hash-${uniqueId()}`, expiresAt: new Date(Date.now() + DAY_MS) });
  const relogin = signToken({ sub: String(shopper.user._id), sid: String(session._id), role: 'customer', type: 'access' }, 3600);
  assert.equal((await api.request('GET', '/carts', { token: relogin })).status, 200);
  // Dữ liệu cũ `inactive` vẫn mở lại được.
  await User.updateOne({ _id: shopper.user._id }, { $set: { status: 'inactive' } });
  assert.equal((await api.request('PATCH', `/admin/users/${shopper.user._id}`, { token: actor.token, body: { status: 'active' } })).status, 200);
});

// ───────────── ĐỊA GIỚI 2 CẤP / LIÊN HỆ ─────────────
test('A6a địa chỉ: tỉnh và phường phải có trong danh mục hành chính, phường thuộc đúng tỉnh; quận/huyện bị bỏ', async () => {
  const account = await createUserWithToken('customer');
  const post = (body) => api.request('POST', '/addresses', { token: account.token, body: { ...ADDRESS, ...body } });
  assert.equal((await post({ province: 'Hồ Chí Minh' })).body.message, 'Tỉnh/thành phố không hợp lệ');
  assert.equal((await post({ ward: 'Phường Ba Đình' })).body.message, 'Phường/xã không thuộc tỉnh/thành phố đã chọn');
  const created = await post({ district: 'Quận 1' });
  assert.equal(created.status, 201, created.body.message);
  assert.equal(created.body.data.district, undefined);

  const id = created.body.data._id;
  const onlyProvince = await api.request('PATCH', `/addresses/${id}`, { token: account.token, body: { province: 'Thành phố Hà Nội' } });
  assert.equal(onlyProvince.status, 400);
  const moved = await api.request('PATCH', `/addresses/${id}`, { token: account.token, body: { province: 'Thành phố Hà Nội', ward: 'Phường Ba Đình' } });
  assert.equal(moved.status, 200, moved.body.message);
});

test('A6b địa chỉ cũ 3 cấp vẫn đặt hàng được (giữ quận/huyện trong bản chụp); chọn lại tỉnh/phường thì bỏ quận/huyện', async () => {
  const { product } = await fx.catalog();
  const shopper = await fx.customer();
  await Address.updateOne({ _id: shopper.addressId }, { $set: { province: 'Hồ Chí Minh', district: 'Quận 1', ward: 'Bến Nghé' } });
  const placed = await fx.placeOrder(shopper, product);
  assert.equal(placed.status, 201, placed.body.message);
  assert.equal(placed.body.data.shippingAddress.district, 'Quận 1');

  const edited = await api.request('PATCH', `/addresses/${shopper.addressId}`, { token: shopper.token, body: { province: ADDRESS.province, ward: ADDRESS.ward } });
  assert.equal(edited.status, 200, edited.body.message);
  assert.equal((await Address.findById(shopper.addressId).lean()).district, undefined);
  const again = await fx.placeOrder(shopper, product);
  assert.equal(again.body.data.shippingAddress.district, undefined);
});

test('L1 liên hệ: khách đăng nhập chỉ gửi chủ đề + nội dung; admin xem và trả lời; khách thấy phản hồi', async () => {
  const shopper = await createUserWithToken('customer');
  const admin = await asAdmin();
  assert.equal((await api.request('POST', '/contacts', { body: { subject: 'Hỏi', message: 'Alo' } })).status, 401, 'khách vãng lai phải đăng nhập');
  assert.equal((await api.request('POST', '/contacts', { token: admin.token, body: { subject: 'Hỏi', message: 'Alo' } })).status, 403);
  assert.equal((await api.request('POST', '/contacts', { token: shopper.token, body: { subject: '  ', message: 'Alo' } })).status, 400);
  assert.equal((await api.request('POST', '/contacts', { token: shopper.token, body: { subject: 'Hỏi', message: 'x'.repeat(2001) } })).status, 400);

  const sent = await api.request('POST', '/contacts', { token: shopper.token, body: { subject: ' Đơn FF-1 ', message: 'Bao giờ giao?', user: String(admin.user._id) } });
  assert.equal(sent.status, 201, sent.body.message);
  assert.equal(sent.body.data.subject, 'Đơn FF-1');
  assert.equal(String(sent.body.data.user), String(shopper.user._id), 'người gửi lấy từ phiên đăng nhập');

  const counters = await api.request('GET', '/admin/counters', { token: admin.token });
  assert.equal(counters.body.data.openContacts, 1);
  const list = await api.request('GET', '/admin/contacts', { token: admin.token });
  assert.equal(list.body.data[0].user.email, shopper.user.email, 'admin thấy tên, email từ tài khoản');

  const id = sent.body.data._id;
  assert.equal((await api.request('PATCH', `/admin/contacts/${id}`, { token: admin.token, body: { reply: '' } })).status, 400);
  assert.equal((await api.request('PATCH', `/admin/contacts/${new mongoose.Types.ObjectId()}`, { token: admin.token, body: { reply: 'Ok' } })).status, 404);
  const replied = await api.request('PATCH', `/admin/contacts/${id}`, { token: admin.token, body: { reply: 'Chiều nay giao ạ' } });
  assert.equal(replied.status, 200, replied.body.message);
  assert.equal((await api.request('GET', '/admin/counters', { token: admin.token })).body.data.openContacts, 0);

  const mine = await api.request('GET', '/contacts/mine', { token: shopper.token });
  assert.equal(mine.body.data[0].reply, 'Chiều nay giao ạ');
  assert.ok(mine.body.data[0].repliedAt);
  const other = await createUserWithToken('customer');
  assert.deepEqual((await api.request('GET', '/contacts/mine', { token: other.token })).body.data, []);
});
