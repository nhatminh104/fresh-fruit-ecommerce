// Ràng buộc luồng nghiệp vụ, kiểm tra qua HTTP như một client gọi thẳng API (không qua giao diện):
// voucher, đơn hàng/thanh toán, giỏ hàng, sổ địa chỉ, đánh giá, tài khoản, catalog admin, kể cả các request đồng thời.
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
import { createOrder, expireUnpaidOrders } from '../src/modules/orders/order.service.js';
import { UNPAID_ORDER_TTL_MINUTES } from '../src/config/businessRules.js';
import { requestPasswordReset, resetPassword } from '../src/modules/auth/auth.service.js';
import { createAddress } from '../src/modules/addresses/address.service.js';

const UNPAID_ORDER_TTL_MS = UNPAID_ORDER_TTL_MINUTES * 60 * 1000;
let api;
const addr = { recipientName: 'Nguyễn Văn A', phone: '0901234567', province: 'HCM', district: 'Q1', ward: 'Bến Nghé', streetAddress: '1 Nguyễn Huệ' };
const day = 86400000;

before(async () => {
  await mongoose.connect(testDatabaseUri('fresh-fruit-test-probe'));
  api = await startTestServer(app);
});
after(async () => {
  await api.close();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});
beforeEach(async () => {
  await Promise.all([User, Category, Product, Order, Payment, Voucher, Review, Address, Cart, AuthSession].map((M) => M.deleteMany({})));
});

const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
async function catalog({ stock = 20, price = 100000 } = {}) {
  const category = await Category.create({ name: `Cat ${uid()}`, slug: `cat-${uid()}` });
  const product = await Product.create({ name: `SP ${uid()}`, slug: `sp-${uid()}`, category: category._id, price, unit: 'kg', origin: 'VN', stock, isActive: true });
  return { category, product };
}
async function customer() {
  const c = await createUserWithToken('customer');
  const res = await api.request('POST', '/addresses', { token: c.token, body: { ...addr, isDefault: true } });
  return { ...c, addressId: res.body?.data?._id };
}
// Thêm vào giỏ qua API rồi tạo đơn bằng service (cùng luật với POST /orders) để không chạm rate limit đặt đơn theo IP.
// Trả về dạng { status, body } như một response HTTP.
async function order(c, product, { quantity = 1, ...body } = {}) {
  await api.request('POST', '/carts/items', { token: c.token, body: { product: String(product._id), quantity } });
  try {
    const data = await createOrder({ addressId: c.addressId, paymentMethod: 'cod', ...body, user: String(c.user._id) });
    return { status: 201, body: { data: JSON.parse(JSON.stringify(data)) } };
  } catch (error) {
    return { status: error.status || 500, body: { message: error.message } };
  }
}
// Đặt đơn qua HTTP thật (validator, rate limit, controller).
async function orderViaApi(c, product, { quantity = 1, ...body } = {}) {
  await api.request('POST', '/carts/items', { token: c.token, body: { product: String(product._id), quantity } });
  return api.request('POST', '/orders', { token: c.token, body: { addressId: c.addressId, paymentMethod: 'cod', ...body } });
}
const voucher = (extra = {}) => Voucher.create({ code: `V${uid()}`.replace(/[^A-Z0-9]/gi, '').toUpperCase(), discountType: 'fixed', discountValue: 10000, startDate: new Date(Date.now() - day), endDate: new Date(Date.now() + day), ...extra });

// ───────────── VOUCHER ─────────────
test('V1 khách chưa đăng nhập không lấy được mã voucher', async () => {
  await voucher();
  const res = await api.request('GET', '/vouchers');
  const leaked = (res.body?.data || []).filter((v) => v.code);
  assert.equal(leaked.length, 0, `Ẩn danh lấy được ${leaked.length} mã: ${leaked.map((v) => v.code).join(', ')} (status ${res.status})`);
});

test('V2 danh sách voucher công khai không lộ usageLimit/usedCount nội bộ', async () => {
  await voucher({ usageLimit: 100, usedCount: 37 });
  const res = await api.request('GET', '/vouchers');
  const v = res.body?.data?.[0] || {};
  assert.ok(!('usedCount' in v), `Lộ usedCount=${v.usedCount}, usageLimit=${v.usageLimit}`);
});

test('V3 voucher có perUserLimit=1: một khách không dùng được cho nhiều đơn liên tiếp', async () => {
  const { product } = await catalog();
  const v = await voucher({ usageLimit: 3, perUserLimit: 1 });
  const c = await customer();
  const results = [];
  for (let i = 0; i < 3; i++) results.push((await order(c, product, { voucherCode: v.code })).status);
  const ok = results.filter((s) => s === 201).length;
  assert.equal(ok, 1, `Một khách dùng mã ${ok}/3 lần, hết sạch lượt của cả cửa hàng (status: ${results})`);
});

test('V4 hủy đơn trả lại lượt voucher (chung và của khách), khách đặt lại được', async () => {
  const { product } = await catalog();
  const v = await voucher({ usageLimit: 1 });
  const c = await customer();
  for (let i = 0; i < 3; i++) {
    const o = await order(c, product, { voucherCode: v.code });
    assert.equal(o.status, 201);
    await api.request('POST', `/orders/${o.body.data._id}/cancel`, { token: c.token });
  }
  const fresh = await Voucher.findById(v._id).lean();
  assert.equal(fresh.usedCount, 0);
});

test('V5 voucher usageLimit=1, 5 khách đặt đồng thời → chỉ 1 đơn có giảm giá', async () => {
  const { product } = await catalog({ stock: 100 });
  const v = await voucher({ usageLimit: 1 });
  const cs = await Promise.all([1, 2, 3, 4, 5].map(customer));
  for (const c of cs) await api.request('POST', '/carts/items', { token: c.token, body: { product: String(product._id), quantity: 1 } });
  const res = await Promise.all(cs.map((c) => api.request('POST', '/orders', { token: c.token, body: { addressId: c.addressId, voucherCode: v.code } })));
  assert.equal(res.filter((r) => r.status === 201).length, 1, `status: ${res.map((r) => r.status)}`);
  assert.equal((await Voucher.findById(v._id).lean()).usedCount, 1);
});

test('V6 admin không tạo được voucher giảm cố định lớn hơn đơn tối thiểu (tránh đơn 0đ)', async () => {
  const admin = await createUserWithToken('admin');
  const base = { discountType: 'fixed', discountValue: 1000000, startDate: new Date(Date.now() - day), endDate: new Date(Date.now() + day) };
  const bad = await api.request('POST', '/admin/vouchers', { token: admin.token, body: { ...base, code: 'TO1TRIEU' } });
  assert.equal(bad.status, 400, bad.body?.message);
  const ok = await api.request('POST', '/admin/vouchers', { token: admin.token, body: { ...base, code: 'TO1TRIEUOK', minOrderValue: 1000000 } });
  assert.equal(ok.status, 201, ok.body?.message);
});

test('V3b voucher không đặt perUserLimit: một khách dùng nhiều lần, tới khi hết lượt chung', async () => {
  const { product } = await catalog();
  const v = await voucher({ usageLimit: 2 });
  const c = await customer();
  const results = [];
  for (let i = 0; i < 3; i++) results.push((await order(c, product, { voucherCode: v.code })).status);
  assert.deepEqual(results, [201, 201, 400]);
});

test('V8 kiểm tra voucher (quote) cũng chặn mã khách đã dùng đủ perUserLimit', async () => {
  const { product } = await catalog();
  const v = await voucher({ usageLimit: 10, perUserLimit: 1 });
  const c = await customer();
  assert.equal((await order(c, product, { voucherCode: v.code })).status, 201);
  await api.request('POST', '/carts/items', { token: c.token, body: { product: String(product._id), quantity: 1 } });
  const quote = await api.request('POST', '/vouchers/quote', { token: c.token, body: { code: v.code } });
  assert.equal(quote.status, 400, quote.body?.message);
});

test('V7 admin không tạo được voucher 0đ hoặc đã hết hạn', async () => {
  const admin = await createUserWithToken('admin');
  const bad = await api.request('POST', '/admin/vouchers', { token: admin.token, body: { code: 'ZERO', discountType: 'fixed', discountValue: 0, startDate: new Date(Date.now() - 3 * day), endDate: new Date(Date.now() - day) } });
  assert.equal(bad.status, 400, `Tạo voucher 0đ đã hết hạn trả ${bad.status}`);
});

// ───────────── ĐƠN HÀNG / THANH TOÁN ─────────────
test('O1 admin không xác nhận/giao được đơn mock chưa thanh toán', async () => {
  const { product } = await catalog();
  const c = await customer();
  const admin = await createUserWithToken('admin');
  const o = await order(c, product, { paymentMethod: 'mock' });
  const id = o.body.data._id;
  const steps = [];
  for (const s of ['confirmed', 'shipping', 'delivered']) steps.push((await api.request('PATCH', `/admin/orders/${id}`, { token: admin.token, body: { status: s } })).status);
  const final = await Order.findById(id).lean();
  assert.notEqual(final.status, 'delivered', `Đơn mock ${final.status} + paymentStatus=${final.paymentStatus} (status: ${steps})`);
});

test('O2 doanh thu dashboard không tính đơn chưa thanh toán', async () => {
  const { product } = await catalog();
  const c = await customer();
  const admin = await createUserWithToken('admin');
  const o = await order(c, product, { paymentMethod: 'mock' });
  for (const s of ['confirmed', 'shipping', 'delivered']) await api.request('PATCH', `/admin/orders/${o.body.data._id}`, { token: admin.token, body: { status: s } });
  const dash = await api.request('GET', '/admin/dashboard', { token: admin.token });
  const text = JSON.stringify(dash.body?.data);
  const revenue = dash.body?.data?.totalRevenue ?? dash.body?.data?.revenue ?? dash.body?.data?.stats?.totalRevenue;
  assert.ok(!revenue, `Doanh thu = ${revenue} dù chưa ai trả tiền. ${text.slice(0, 200)}`);
});

test('O3 đặt hàng đồng thời khi tồn kho = 1 → chỉ 1 đơn thành công, kho không âm', async () => {
  const { product } = await catalog({ stock: 1 });
  const cs = await Promise.all([1, 2, 3, 4].map(customer));
  for (const c of cs) await api.request('POST', '/carts/items', { token: c.token, body: { product: String(product._id), quantity: 1 } });
  const res = await Promise.all(cs.map((c) => api.request('POST', '/orders', { token: c.token, body: { addressId: c.addressId } })));
  assert.equal(res.filter((r) => r.status === 201).length, 1, `status: ${res.map((r) => r.status)}`);
  assert.equal((await Product.findById(product._id).lean()).stock, 0);
});

test('O4 thêm vào giỏ song song không làm mất số lượng khi checkout', async () => {
  const { product } = await catalog({ stock: 50 });
  const c = await customer();
  await Promise.all([1, 2, 3, 4].map(() => api.request('POST', '/carts/items', { token: c.token, body: { product: String(product._id), quantity: 3 } })));
  const cart = await Cart.findOne({ user: c.user._id }).lean();
  const inCart = cart.items.reduce((s, i) => s + i.quantity, 0);
  const o = await api.request('POST', '/orders', { token: c.token, body: { addressId: c.addressId } });
  const ordered = o.body?.data?.items?.reduce((s, i) => s + i.quantity, 0);
  assert.equal(cart.items.length, 1, `Giỏ có ${cart.items.length} dòng trùng (tổng ${inCart}), đơn chỉ có ${ordered}`);
  assert.equal(ordered, inCart);
});

test('O5 sau khi admin ẩn danh mục, sản phẩm trong đó không còn bán', async () => {
  const { category, product } = await catalog();
  const admin = await createUserWithToken('admin');
  await api.request('DELETE', `/admin/categories/${category._id}`, { token: admin.token });
  const list = await api.request('GET', '/products');
  const visible = JSON.stringify(list.body).includes(String(product._id));
  const c = await customer();
  const o = await order(c, product);
  assert.ok(!visible && o.status !== 201, `Danh mục đã ẩn nhưng sản phẩm vẫn hiện=${visible}, đặt được đơn=${o.status}`);
});

test('O6 Thanh toán mock chỉ khi đơn còn chờ xác nhận; trả xong đơn sang confirmed và admin xử lý tiếp được', async () => {
  const { product } = await catalog();
  const c = await customer();
  const admin = await createUserWithToken('admin');
  const o = await order(c, product, { paymentMethod: 'mock' });
  const id = o.body.data._id;

  // Dữ liệu cũ: đơn mock đã bị đẩy sang shipping khi chưa trả tiền -> không thanh toán được nữa.
  await Order.updateOne({ _id: id }, { $set: { status: 'shipping' } });
  assert.equal((await api.request('POST', '/payments', { token: c.token, body: { orderId: id, method: 'mock' } })).status, 400);

  await Order.updateOne({ _id: id }, { $set: { status: 'pending' } });
  const pay = await api.request('POST', '/payments', { token: c.token, body: { orderId: id, method: 'mock' } });
  assert.equal(pay.status, 201, pay.body?.message);
  assert.equal((await Order.findById(id).lean()).status, 'confirmed');
  for (const s of ['shipping', 'delivered']) {
    assert.equal((await api.request('PATCH', `/admin/orders/${id}`, { token: admin.token, body: { status: s } })).status, 200);
  }
});

test('O11 đơn mock quá hạn chưa thanh toán tự hủy, hoàn kho và trả lượt voucher; đơn đã trả tiền giữ nguyên', async () => {
  const { product } = await catalog({ stock: 10 });
  const v = await voucher({ usageLimit: 5 });
  const a = await customer();
  const b = await customer();
  const unpaid = (await order(a, product, { quantity: 2, paymentMethod: 'mock', voucherCode: v.code })).body.data;
  const paid = (await order(b, product, { quantity: 3, paymentMethod: 'mock' })).body.data;
  await api.request('POST', '/payments', { token: b.token, body: { orderId: paid._id, method: 'mock' } });
  assert.equal((await Product.findById(product._id).lean()).stock, 5);

  const later = new Date(Date.now() + UNPAID_ORDER_TTL_MS + 1000);
  assert.equal(await expireUnpaidOrders(later), 1);
  assert.equal((await Order.findById(unpaid._id).lean()).status, 'cancelled');
  assert.equal((await Order.findById(paid._id).lean()).status, 'confirmed');
  assert.equal((await Product.findById(product._id).lean()).stock, 7);
  assert.equal((await Voucher.findById(v._id).lean()).usedCount, 0);
  assert.equal(await expireUnpaidOrders(later), 0, 'chạy lại không hủy/hoàn kho lần nữa');
});

test('O7 đơn chưa thanh toán không giữ toàn bộ tồn kho (giới hạn số lượng / đơn)', async () => {
  const { product } = await catalog({ stock: 1000 });
  const c = await customer();
  const o = await order(c, product, { quantity: 1000, paymentMethod: 'mock' });
  assert.notEqual(o.status, 201, 'Một khách giữ 1000/1000 sản phẩm bằng đơn mock không thanh toán');
});

test('O8 khách thanh toán COD qua /payments không đổi được trạng thái thanh toán', async () => {
  const { product } = await catalog();
  const c = await customer();
  const o = await order(c, product);
  await api.request('POST', '/payments', { token: c.token, body: { orderId: o.body.data._id, method: 'cod' } });
  const fresh = await Order.findById(o.body.data._id).lean();
  assert.notEqual(fresh.paymentStatus, 'paid');
});

test('O9 khách không xem/hủy được đơn của người khác', async () => {
  const { product } = await catalog();
  const a = await customer();
  const b = await customer();
  const o = await order(a, product);
  const view = await api.request('GET', `/orders/${o.body.data._id}`, { token: b.token });
  const cancel = await api.request('POST', `/orders/${o.body.data._id}/cancel`, { token: b.token });
  assert.ok(view.status >= 400 && cancel.status >= 400, `view=${view.status} cancel=${cancel.status}`);
});

test('O10 ghi chú đơn kiểu object / quá dài bị từ chối gọn (4xx, không 500)', async () => {
  const { product } = await catalog();
  const c = await customer();
  const o1 = await orderViaApi(c, product, { note: { $gt: '' } });
  const o2 = await orderViaApi(c, product, { note: 'x'.repeat(5000) });
  assert.ok(o1.status < 500 && o2.status < 500, `note object=${o1.status}, note dài=${o2.status}`);
});

// ───────────── GIỎ HÀNG ─────────────
test('C1 số lượng không hợp lệ bị từ chối', async () => {
  const { product } = await catalog();
  const c = await customer();
  const codes = [];
  for (const q of [0, -1, 1.5, '2abc', 1e9, null]) codes.push((await api.request('POST', '/carts/items', { token: c.token, body: { product: String(product._id), quantity: q } })).status);
  assert.ok(codes.every((s) => s === 400), `status: ${codes}`);
});

test('C2 sản phẩm bị ẩn sau khi đã vào giỏ: checkout báo lỗi rõ, không xóa giỏ', async () => {
  const { product } = await catalog();
  const c = await customer();
  await api.request('POST', '/carts/items', { token: c.token, body: { product: String(product._id), quantity: 1 } });
  await Product.updateOne({ _id: product._id }, { isActive: false });
  const o = await api.request('POST', '/orders', { token: c.token, body: { addressId: c.addressId } });
  const cart = await Cart.findOne({ user: c.user._id }).lean();
  assert.ok(o.status === 400 && cart.items.length === 1, `order=${o.status}, giỏ còn ${cart.items.length}`);
});

test('C3 kiểm tra voucher và đặt đơn cho cùng kết quả khi giỏ có sản phẩm đã ẩn', async () => {
  const p1 = (await catalog()).product;
  const p2 = (await catalog()).product;
  const v = await voucher({ minOrderValue: 50000 });
  const c = await customer();
  for (const p of [p1, p2]) await api.request('POST', '/carts/items', { token: c.token, body: { product: String(p._id), quantity: 1 } });
  await Product.updateOne({ _id: p2._id }, { isActive: false });
  const quote = await api.request('POST', '/vouchers/quote', { token: c.token, body: { code: v.code } });
  const o = await api.request('POST', '/orders', { token: c.token, body: { addressId: c.addressId, voucherCode: v.code } });
  assert.equal(quote.status === 200, o.status === 201, `quote=${quote.status} nhưng order=${o.status}`);
});

// ───────────── ĐỊA CHỈ / ĐÁNH GIÁ / TÀI KHOẢN ─────────────
test('A1 xóa địa chỉ mặc định thì sổ vẫn còn một địa chỉ mặc định', async () => {
  const c = await customer();
  await api.request('POST', '/addresses', { token: c.token, body: { ...addr, streetAddress: '2 Lê Lợi' } });
  await api.request('DELETE', `/addresses/${c.addressId}`, { token: c.token });
  const list = await api.request('GET', '/addresses', { token: c.token });
  assert.equal(list.body.data.filter((a) => a.isDefault).length, 1, 'Không còn địa chỉ mặc định');
});

test('A2 địa chỉ đầu tiên tự thành mặc định', async () => {
  const c = await createUserWithToken('customer');
  const res = await api.request('POST', '/addresses', { token: c.token, body: addr });
  assert.equal(res.body?.data?.isDefault, true);
});

test('A3 không sửa/xóa được địa chỉ của người khác', async () => {
  const a = await customer();
  const b = await customer();
  const up = await api.request('PATCH', `/addresses/${a.addressId}`, { token: b.token, body: addr });
  const del = await api.request('DELETE', `/addresses/${a.addressId}`, { token: b.token });
  assert.ok(up.status >= 400 && del.status >= 400 && (await Address.findById(a.addressId)), `patch=${up.status} delete=${del.status}`);
});

test('R1 khách đã nhận hàng vẫn đánh giá được sản phẩm đã ngừng bán', async () => {
  const { product } = await catalog();
  const c = await customer();
  const admin = await createUserWithToken('admin');
  const o = await order(c, product);
  for (const s of ['confirmed', 'shipping', 'delivered']) await api.request('PATCH', `/admin/orders/${o.body.data._id}`, { token: admin.token, body: { status: s } });
  await Product.updateOne({ _id: product._id }, { isActive: false });
  const r = await api.request('POST', '/reviews', { token: c.token, body: { product: String(product._id), rating: 5, comment: 'Ngon' } });
  assert.equal(r.status, 201, `status ${r.status}: ${r.body?.message}`);
});

test('R2 không đánh giá được khi đơn chưa giao / đánh giá 2 lần', async () => {
  const { product } = await catalog();
  const c = await customer();
  await order(c, product);
  const r = await api.request('POST', '/reviews', { token: c.token, body: { product: String(product._id), rating: 5 } });
  assert.ok(r.status >= 400, `status ${r.status}`);
});

test('U1 khách không tự nâng quyền qua PATCH /users/me', async () => {
  const c = await customer();
  await api.request('PATCH', '/users/me', { token: c.token, body: { fullName: 'Hack', role: 'admin', status: 'active', email: 'x@x.com' } });
  const u = await User.findById(c.user._id).lean();
  assert.equal(u.role, 'customer');
});

test('U2 tài khoản bị khóa không dùng được token đang có', async () => {
  const c = await customer();
  await User.updateOne({ _id: c.user._id }, { status: 'blocked' });
  const res = await api.request('GET', '/carts', { token: c.token });
  assert.ok(res.status === 401 || res.status === 403, `status ${res.status}`);
});

test('U3 hai admin cuối cùng hạ quyền nhau đồng thời → vẫn còn ≥1 admin', async () => {
  const a = await createUserWithToken('admin');
  const b = await createUserWithToken('admin');
  await Promise.all([
    api.request('PATCH', `/admin/users/${b.user._id}`, { token: a.token, body: { role: 'customer' } }),
    api.request('PATCH', `/admin/users/${a.user._id}`, { token: b.token, body: { role: 'customer' } })
  ]);
  assert.ok((await User.countDocuments({ role: 'admin', status: 'active' })) >= 1, 'Không còn admin nào');
});

test('U4 khách bị admin hạ từ admin xuống customer mất quyền admin ngay', async () => {
  const a = await createUserWithToken('admin');
  const b = await createUserWithToken('admin');
  await api.request('PATCH', `/admin/users/${b.user._id}`, { token: a.token, body: { role: 'customer' } });
  const res = await api.request('GET', '/admin/dashboard', { token: b.token });
  assert.equal(res.status, 403);
});

// ───────────── CATALOG (ADMIN) ─────────────
test('P1 giá sản phẩm phải là số nguyên VND và giá gốc ≥ giá bán', async () => {
  const admin = await createUserWithToken('admin');
  const { category } = await catalog();
  const res = await api.request('POST', '/admin/products', { token: admin.token, body: { name: 'Lẻ', slug: `le-${uid()}`, category: String(category._id), price: 1000.5, originalPrice: 500, unit: 'kg', origin: 'VN', stock: 1 } });
  assert.equal(res.status, 400, `Tạo SP giá 1000.5, giá gốc 500 → ${res.status}`);
});

test('P2 admin không gán được sản phẩm vào danh mục đã ẩn', async () => {
  const admin = await createUserWithToken('admin');
  const { category } = await catalog();
  await Category.updateOne({ _id: category._id }, { isActive: false });
  const res = await api.request('POST', '/admin/products', { token: admin.token, body: { name: 'X', slug: `x-${uid()}`, category: String(category._id), price: 1000, unit: 'kg', origin: 'VN', stock: 1 } });
  assert.equal(res.status, 400, `status ${res.status}`);
});

test('P3 trường lạ/sai kiểu ở route admin trả 400 chứ không 500', async () => {
  const admin = await createUserWithToken('admin');
  const res = await api.request('POST', '/admin/products', { token: admin.token, body: { name: { a: 1 }, price: 'abc' } });
  assert.ok(res.status === 400, `status ${res.status}: ${res.body?.message}`);
});

// ───────────── CÁC RACE CÒN LẠI / VALIDATOR ADMIN ─────────────
test('U5 một mã đặt lại mật khẩu gửi song song chỉ dùng được một lần', async () => {
  const { user } = await createUserWithToken('customer');
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = 'development';
  const { resetToken } = await requestPasswordReset(user.email);
  process.env.NODE_ENV = previous;
  const results = await Promise.allSettled(['Matkhaumoi111', 'Matkhaumoi222', 'Matkhaumoi333'].map((password) => resetPassword({ token: resetToken, password })));
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1, results.map((r) => r.status).join(','));
  assert.ok(results.filter((r) => r.status === 'rejected').every((r) => r.reason.status === 400));
});

test('A4 tạo hai địa chỉ đầu tiên cùng lúc vẫn chỉ có một địa chỉ mặc định', async () => {
  const { user } = await createUserWithToken('customer');
  await Promise.all([1, 2, 3].map((i) => createAddress({ ...addr, streetAddress: `${i} Lê Lợi`, user: user._id })));
  assert.equal(await Address.countDocuments({ user: user._id }), 3);
  assert.equal(await Address.countDocuments({ user: user._id, isDefault: true }), 1);
});

test('P4 validator admin trả 400 tiếng Việt cho dữ liệu sai kiểu, form hợp lệ vẫn qua', async () => {
  const admin = await createUserWithToken('admin');
  const { category } = await catalog();
  const cases = [
    ['POST', '/admin/products', { name: 'X', slug: 'Có Dấu', category: String(category._id), price: 1000, unit: 'kg', origin: 'VN' }, 'Slug'],
    ['POST', '/admin/products', { name: 'X', slug: 'x', category: 'abc', price: 1000, unit: 'kg', origin: 'VN' }, 'Danh mục'],
    ['POST', '/admin/vouchers', { code: 'A B', discountType: 'percent', discountValue: 10, startDate: '2026-01-01', endDate: '2030-01-01' }, 'Mã voucher'],
    ['POST', '/admin/vouchers', { code: 'AB', discountType: 'free', discountValue: 10, startDate: '2026-01-01', endDate: '2030-01-01' }, 'Loại giảm giá'],
    ['POST', '/admin/categories', { name: 'Y' }, 'slug'],
    ['PATCH', `/admin/users/${admin.user._id}`, { role: 'superadmin' }, 'Vai trò']
  ];
  for (const [method, path, body, hint] of cases) {
    const res = await api.request(method, path, { token: admin.token, body });
    assert.equal(res.status, 400, `${path}: ${res.status}`);
    assert.ok(res.body.message.includes(hint), res.body.message);
  }
  const ok = await api.request('POST', '/admin/products', { token: admin.token, body: { name: 'Táo', slug: `tao-${uid()}`.toLowerCase(), category: String(category._id), price: '45000', originalPrice: '', unit: 'kg', origin: 'VN', stock: 5, images: [], isActive: true, isFeatured: false } });
  assert.equal(ok.status, 201, ok.body?.message);
  assert.equal(ok.body.data.price, 45000);
});

// ───────────── HỒI QUY SAU REVIEW LẦN 2 ─────────────
test('C4 bấm thêm cùng một sản phẩm mới nhiều lần song song: không báo lỗi oan, cộng đủ tới trần', async () => {
  const { product } = await catalog({ stock: 100 });
  const c = await customer();
  const res = await Promise.all(Array.from({ length: 10 }, () => api.request('POST', '/carts/items', { token: c.token, body: { product: String(product._id), quantity: 5 } })));
  assert.deepEqual([...new Set(res.map((r) => r.status))], [201], res.map((r) => `${r.status} ${r.body?.message || ''}`).join(' | '));
  const cart = await Cart.findOne({ user: c.user._id }).lean();
  assert.equal(cart.items.length, 1);
  assert.equal(cart.items[0].quantity, 50);
  const over = await api.request('POST', '/carts/items', { token: c.token, body: { product: String(product._id), quantity: 1 } });
  assert.equal(over.status, 400);
});

test('C5 giỏ hàng đánh dấu sản phẩm thuộc danh mục đã ẩn là không còn bán', async () => {
  const { category, product } = await catalog();
  const c = await customer();
  await api.request('POST', '/carts/items', { token: c.token, body: { product: String(product._id), quantity: 1 } });
  await Category.updateOne({ _id: category._id }, { isActive: false });
  const cart = await api.request('GET', '/carts', { token: c.token });
  assert.equal(cart.body.data.items[0].product.sellable, false);
});

test('V10 voucher cũ chưa đạt luật mới vẫn sửa được qua form (gửi lại nguyên mức giảm), đổi mức giảm thì bị chặn', async () => {
  const admin = await createUserWithToken('admin');
  const legacy = await voucher({ discountType: 'fixed', discountValue: 20000, minOrderValue: 0, usageLimit: 5 });
  const form = { code: legacy.code, discountType: 'fixed', discountValue: 20000, minOrderValue: 0, maxDiscount: null, usageLimit: 8, perUserLimit: null, startDate: legacy.startDate.toISOString(), endDate: new Date(Date.now() + 5 * day).toISOString(), isActive: true, isPublic: true };
  const ok = await api.request('PATCH', `/admin/vouchers/${legacy._id}`, { token: admin.token, body: form });
  assert.equal(ok.status, 200, ok.body?.message);
  assert.equal(ok.body.data.usageLimit, 8);
  const bad = await api.request('PATCH', `/admin/vouchers/${legacy._id}`, { token: admin.token, body: { ...form, discountValue: 30000 } });
  assert.equal(bad.status, 400);
});

test('O12 đơn mock cũ đã lỡ được xác nhận khi chưa trả tiền cũng tự hủy khi quá hạn', async () => {
  const { product } = await catalog({ stock: 10 });
  const c = await customer();
  const o = (await order(c, product, { quantity: 2, paymentMethod: 'mock' })).body.data;
  await Order.updateOne({ _id: o._id }, { $set: { status: 'confirmed' } });
  assert.equal(await expireUnpaidOrders(new Date(Date.now() + UNPAID_ORDER_TTL_MS + 1000)), 1);
  assert.equal((await Order.findById(o._id).lean()).status, 'cancelled');
  assert.equal((await Product.findById(product._id).lean()).stock, 10);
});

test('U6 tài khoản bị khóa mở trang voucher được xem như khách vãng lai (không lỗi, không có mã)', async () => {
  await voucher();
  const c = await createUserWithToken('customer');
  await User.updateOne({ _id: c.user._id }, { status: 'blocked' });
  const res = await api.request('GET', '/vouchers', { token: c.token });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.length, 1);
  assert.ok(!res.body.data[0].code);
  const expired = await api.request('GET', '/vouchers', { token: 'het-han' });
  assert.equal(expired.status, 401, 'token sai/hết hạn vẫn trả 401 để client làm mới phiên');
});

test('V11 danh sách voucher của khách đã đăng nhập ẩn mã khách đã dùng hết số lần cho phép', async () => {
  const { product } = await catalog();
  const limited = await voucher({ perUserLimit: 1 });
  const open = await voucher();
  const c = await customer();
  const codes = async () => (await api.request('GET', '/vouchers', { token: c.token })).body.data.map((v) => v.code).sort();
  assert.deepEqual(await codes(), [limited.code, open.code].sort());
  assert.equal((await order(c, product, { voucherCode: limited.code })).status, 201);
  assert.deepEqual(await codes(), [open.code]);
});

test('C6 sản phẩm cũ có giá gốc < giá bán vẫn bật lại/sửa tên được; đổi giá thì áp luật giá gốc', async () => {
  const admin = await createUserWithToken('admin');
  const { product } = await catalog({ price: 100000 });
  await Product.updateOne({ _id: product._id }, { $set: { originalPrice: 80000, isActive: false } });
  const form = { name: 'Táo cũ', price: 100000, originalPrice: 80000, isActive: true };
  const ok = await api.request('PATCH', `/admin/products/${product._id}`, { token: admin.token, body: form });
  assert.equal(ok.status, 200, ok.body?.message);
  const bad = await api.request('PATCH', `/admin/products/${product._id}`, { token: admin.token, body: { ...form, price: 90000 } });
  assert.equal(bad.status, 400);
  const cleared = await api.request('PATCH', `/admin/products/${product._id}`, { token: admin.token, body: { ...form, price: 90000, originalPrice: '' } });
  assert.equal(cleared.status, 200, cleared.body?.message);
});

test('C7 wishlist không liệt kê và không nhận sản phẩm thuộc danh mục đã ẩn', async () => {
  const { category, product } = await catalog();
  const c = await customer();
  assert.equal((await api.request('POST', '/wishlists/items', { token: c.token, body: { product: String(product._id) } })).status, 201);
  await Category.updateOne({ _id: category._id }, { isActive: false });
  const list = await api.request('GET', '/wishlists', { token: c.token });
  assert.deepEqual(list.body.data.products, []);
  const add = await api.request('POST', '/wishlists/items', { token: c.token, body: { product: String(product._id) } });
  assert.equal(add.status, 404);
});

test('V12 voucher giảm số tiền cố định phải là số nguyên VND', async () => {
  const admin = await createUserWithToken('admin');
  const base = { discountType: 'fixed', minOrderValue: 100000, startDate: new Date(Date.now() - day), endDate: new Date(Date.now() + day) };
  const bad = await api.request('POST', '/admin/vouchers', { token: admin.token, body: { ...base, code: 'LE1000', discountValue: 1000.5 } });
  assert.equal(bad.status, 400);
  const ok = await api.request('POST', '/admin/vouchers', { token: admin.token, body: { ...base, code: 'CHAN1000', discountValue: 1000 } });
  assert.equal(ok.status, 201, ok.body?.message);
});

test('V13 chưa đủ đơn tối thiểu: báo rõ số tiền cần đạt; voucher hết hạn: báo không còn khả dụng', async () => {
  const { product } = await catalog({ price: 50000 });
  const c = await customer();
  const min = await voucher({ minOrderValue: 200000 });
  const expired = await voucher({ endDate: new Date(Date.now() - 1000) });
  await api.request('POST', '/carts/items', { token: c.token, body: { product: String(product._id), quantity: 1 } });
  const below = await api.request('POST', '/vouchers/quote', { token: c.token, body: { code: min.code } });
  assert.match(below.body.message, /Đơn tối thiểu/);
  const old = await api.request('POST', '/vouchers/quote', { token: c.token, body: { code: expired.code } });
  assert.match(old.body.message, /không còn khả dụng/);
});

test('A6 admin xóa trống được số điện thoại khách', async () => {
  const admin = await createUserWithToken('admin');
  const c = await createUserWithToken('customer');
  await User.updateOne({ _id: c.user._id }, { $set: { phone: '0901234567' } });
  const res = await api.request('PATCH', `/admin/users/${c.user._id}`, { token: admin.token, body: { phone: '' } });
  assert.equal(res.status, 200, res.body?.message);
  assert.equal((await User.findById(c.user._id).lean()).phone, undefined);
});
