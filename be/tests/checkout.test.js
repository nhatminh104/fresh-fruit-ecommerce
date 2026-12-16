import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

process.env.JWT_SECRET = 'fresh-fruit-test-secret';
process.env.SEED_PASSWORD_SALT = 'fresh-fruit-test-salt';

const { default: app } = await import('../src/app.js');
import User from '../src/modules/users/user.model.js';
import AuthSession from '../src/modules/auth/auth.model.js';
import Category from '../src/modules/categories/category.model.js';
import Product from '../src/modules/products/product.model.js';
import Cart from '../src/modules/carts/cart.model.js';
import Address from '../src/modules/addresses/address.model.js';
import Order from '../src/modules/orders/order.model.js';
import Voucher from '../src/modules/vouchers/voucher.model.js';
import { testDatabaseUri } from './helpers/db.js';
import { startTestServer, createUserWithToken } from './helpers/http.js';

let api;
let customer;
let product;
let other;

const addressBody = { recipientName: 'Nguyễn Văn A', phone: '0901234567', province: 'Thành phố Hồ Chí Minh', ward: 'Phường Sài Gòn', streetAddress: '1 Nguyễn Huệ' };

before(async () => {
  await mongoose.connect(testDatabaseUri('fresh-fruit-test-checkout'));
  await Order.syncIndexes();
  api = await startTestServer(app);
});

after(async () => {
  await api.close();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await Promise.all([User, AuthSession, Category, Product, Cart, Address, Order, Voucher].map((Model) => Model.deleteMany({})));
  customer = await createUserWithToken('customer');
  const category = await Category.create({ name: 'Trái cây', slug: 'trai-cay' });
  product = await Product.create({ name: 'Táo Envy', slug: 'tao-envy', category: category._id, price: 100000, unit: 'kg', origin: 'NZ', stock: 10 });
  other = await Product.create({ name: 'Cam', slug: 'cam', category: category._id, price: 50000, unit: 'kg', origin: 'VN', stock: 10 });
});

const as = (user) => ({
  get: (path) => api.request('GET', path, { token: user.token }),
  post: (path, body) => api.request('POST', path, { token: user.token, body }),
  patch: (path, body) => api.request('PATCH', path, { token: user.token, body })
});

async function addressFor(user, extra = {}) {
  const res = await as(user).post('/addresses', { ...addressBody, ...extra });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data._id;
}

test('checkout tạo đơn từ toàn bộ giỏ trên server và xóa giỏ', async () => {
  const me = as(customer);
  await me.post('/carts/items', { product: String(product._id), quantity: 2 });
  await me.post('/carts/items', { product: String(other._id), quantity: 1 });
  const addressId = await addressFor(customer);

  const res = await me.post('/orders', {
    addressId,
    paymentMethod: 'cod',
    // items gửi kèm bị bỏ qua: đơn luôn theo giỏ server
    items: [{ product: String(product._id), quantity: 9 }],
    idempotencyKey: 'checkout-from-cart-1'
  });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  const quantities = Object.fromEntries(res.body.data.items.map((item) => [item.productName, item.quantity]));
  assert.deepEqual(quantities, { 'Táo Envy': 2, Cam: 1 });
  assert.equal(res.body.data.subtotal, 250000);

  assert.equal((await Cart.findOne({ user: customer.user._id }).lean()).items.length, 0);
  assert.equal((await Product.findById(product._id).lean()).stock, 8);
});

test('checkout với giỏ rỗng trả 400 và không tạo đơn', async () => {
  const addressId = await addressFor(customer);
  const res = await as(customer).post('/orders', { addressId, paymentMethod: 'cod' });
  assert.equal(res.status, 400);
  assert.equal(await Order.countDocuments(), 0);
});

test('checkout bắt buộc chọn địa chỉ trong sổ địa chỉ của chính mình', async () => {
  const me = as(customer);
  await me.post('/carts/items', { product: String(product._id), quantity: 1 });

  assert.equal((await me.post('/orders', { paymentMethod: 'cod', shippingAddress: addressBody })).status, 400);

  const stranger = await createUserWithToken('customer');
  const strangersAddress = await addressFor(stranger);
  const res = await me.post('/orders', { addressId: strangersAddress, paymentMethod: 'cod' });
  assert.equal(res.status, 404);
  assert.equal((await Product.findById(product._id).lean()).stock, 10, 'không trừ kho khi lỗi địa chỉ');
  assert.equal((await Cart.findOne({ user: customer.user._id }).lean()).items.length, 1, 'giỏ còn nguyên');
});

test('đơn giữ bản chụp địa chỉ, sửa sổ địa chỉ sau đó không ảnh hưởng', async () => {
  const me = as(customer);
  await me.post('/carts/items', { product: String(product._id), quantity: 1 });
  const addressId = await addressFor(customer);
  const order = (await me.post('/orders', { addressId, paymentMethod: 'cod' })).body.data;

  await me.patch(`/addresses/${addressId}`, { streetAddress: '99 Lê Lợi' });
  const saved = await Order.findById(order._id).lean();
  assert.equal(saved.shippingAddress.streetAddress, '1 Nguyễn Huệ');
});

test('sổ địa chỉ luôn chỉ có một địa chỉ mặc định', async () => {
  await addressFor(customer, { isDefault: true });
  await Promise.all([addressFor(customer, { isDefault: true }), addressFor(customer, { isDefault: true })]);
  assert.equal(await Address.countDocuments({ user: customer.user._id, isDefault: true }), 1);
});

async function placeOrder(user, { paymentMethod = 'cod', quantity = 1 } = {}) {
  const me = as(user);
  await me.post('/carts/items', { product: String(product._id), quantity });
  const addressId = await addressFor(user);
  const res = await me.post('/orders', { addressId, paymentMethod });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data;
}

test('khách không hủy được đơn đã thanh toán; admin hủy được và đơn chuyển đã hoàn tiền', async () => {
  const admin = await createUserWithToken('admin');
  const order = await placeOrder(customer, { paymentMethod: 'mock' });
  assert.equal((await as(customer).post('/payments', { orderId: order._id, method: 'mock' })).status, 201);

  const byCustomer = await as(customer).post(`/orders/${order._id}/cancel`);
  assert.equal(byCustomer.status, 400);
  assert.equal((await Order.findById(order._id).lean()).status, 'confirmed');

  const byAdmin = await as(admin).patch(`/admin/orders/${order._id}`, { status: 'cancelled' });
  assert.equal(byAdmin.status, 200);
  const saved = await Order.findById(order._id).lean();
  assert.equal(saved.status, 'cancelled');
  assert.equal(saved.paymentStatus, 'refunded');
  assert.equal((await Product.findById(product._id).lean()).stock, 10, 'hoàn tồn kho');

  // Thời điểm và số tiền hoàn lưu trên Thanh toán, hiện ở chi tiết đơn của khách và admin.
  for (const res of [await as(customer).get(`/orders/${order._id}`), await as(admin).get(`/admin/orders/${order._id}`)]) {
    assert.equal(res.body.data.refund.amount, order.totalAmount);
    assert.equal(new Date(res.body.data.refund.refundedAt).getTime(), new Date(saved.cancelledAt).getTime());
  }
});

test('khách hủy đơn chưa thanh toán: hoàn tồn kho', async () => {
  const order = await placeOrder(customer, { quantity: 3 });
  const res = await as(customer).post(`/orders/${order._id}/cancel`);
  assert.equal(res.status, 200);
  assert.equal((await Product.findById(product._id).lean()).stock, 10);
});

test('khách hủy và admin xác nhận cùng lúc: không hồi sinh đơn đã hủy, kho hoàn đúng một lần', async () => {
  const admin = await createUserWithToken('admin');
  for (let round = 0; round < 5; round += 1) {
    await Product.updateOne({ _id: product._id }, { $set: { stock: 10 } });
    const order = await placeOrder(customer, { quantity: 2 });
    const [cancel, confirm] = await Promise.all([
      as(customer).post(`/orders/${order._id}/cancel`),
      as(admin).patch(`/admin/orders/${order._id}`, { status: 'confirmed' })
    ]);
    const saved = await Order.findById(order._id).lean();
    const stock = (await Product.findById(product._id).lean()).stock;
    // Thứ tự hợp lệ: (hủy → xác nhận bị từ chối) hoặc (xác nhận → hủy đơn đã xác nhận) hoặc (xác nhận, hủy thua).
    // Bất biến: khách hủy thành công thì đơn cuối cùng là đã hủy và kho hoàn đúng một lần.
    if (cancel.status === 200) {
      assert.equal(saved.status, 'cancelled', `vòng ${round}: đơn đã hủy không được hồi sinh`);
      assert.equal(stock, 10, `vòng ${round}: kho hoàn đúng một lần`);
    } else {
      assert.equal(confirm.status, 200, `vòng ${round}`);
      assert.equal(saved.status, 'confirmed');
      assert.equal(stock, 8);
    }
  }
});

test('admin chỉ xác nhận và giao; đơn đang giao admin không đổi được nữa, khách xác nhận đã nhận thì COD thành đã thanh toán', async () => {
  const admin = await createUserWithToken('admin');
  const order = await placeOrder(customer);
  assert.equal((await as(admin).patch(`/admin/orders/${order._id}`, { status: 'shipping' })).status, 400, 'không nhảy cóc');
  // Khách chưa nhận được đơn chưa giao.
  assert.equal((await as(customer).post(`/orders/${order._id}/receive`)).status, 400);
  assert.equal((await as(customer).post(`/orders/${order._id}/return`)).status, 400);
  for (const status of ['confirmed', 'shipping']) {
    assert.equal((await as(admin).patch(`/admin/orders/${order._id}`, { status })).status, 200, status);
  }
  // Đơn đang giao chờ khách: admin không giao xong, không hủy được.
  const adminDelivered = await as(admin).patch(`/admin/orders/${order._id}`, { status: 'delivered' });
  assert.equal(adminDelivered.status, 400);
  assert.equal(adminDelivered.body.message, 'Trạng thái đơn hàng không hợp lệ');
  assert.equal((await as(admin).patch(`/admin/orders/${order._id}`, { status: 'cancelled' })).status, 400);

  // Khách khác không xác nhận hộ được.
  const stranger = await createUserWithToken('customer');
  assert.equal((await as(stranger).post(`/orders/${order._id}/receive`)).status, 403);

  const received = await as(customer).post(`/orders/${order._id}/receive`);
  assert.equal(received.status, 200, JSON.stringify(received.body));
  const saved = await Order.findById(order._id).lean();
  assert.equal(saved.status, 'delivered');
  assert.equal(saved.paymentStatus, 'paid');
  assert.ok(saved.deliveredAt);
  assert.equal((await as(customer).post(`/orders/${order._id}/receive`)).status, 400, 'không xác nhận hai lần');
  assert.equal((await as(customer).post(`/orders/${order._id}/return`)).status, 400, 'đã nhận thì không trả qua luồng này');
});

test('khách trả hàng khi đang giao: đơn đã hủy, ghi nhận trả hàng, hoàn tồn kho; đơn đã trả trước thì hoàn tiền', async () => {
  const admin = await createUserWithToken('admin');
  const ship = async (order) => {
    for (const status of ['confirmed', 'shipping']) {
      assert.equal((await as(admin).patch(`/admin/orders/${order._id}`, { status })).status, 200, status);
    }
  };

  const cod = await placeOrder(customer, { quantity: 2 });
  await ship(cod);
  assert.equal((await Product.findById(product._id).lean()).stock, 8);
  const returned = await as(customer).post(`/orders/${cod._id}/return`);
  assert.equal(returned.status, 200, JSON.stringify(returned.body));
  const savedCod = await Order.findById(cod._id).lean();
  assert.equal(savedCod.status, 'cancelled');
  assert.ok(savedCod.returnedAt && savedCod.cancelledAt);
  assert.equal(savedCod.paymentStatus, 'pending', 'COD chưa trả tiền thì không có gì để hoàn');
  assert.equal((await Product.findById(product._id).lean()).stock, 10, 'hàng trả về kho đúng một lần');
  assert.equal((await as(customer).post(`/orders/${cod._id}/return`)).status, 400);
  assert.equal((await Product.findById(product._id).lean()).stock, 10);

  const prepaid = await placeOrder(customer, { paymentMethod: 'mock' });
  assert.equal((await as(customer).post('/payments', { orderId: prepaid._id, method: 'mock' })).status, 201);
  assert.equal((await as(admin).patch(`/admin/orders/${prepaid._id}`, { status: 'shipping' })).status, 200);
  assert.equal((await as(customer).post(`/orders/${prepaid._id}/return`)).status, 200);
  assert.equal((await Order.findById(prepaid._id).lean()).paymentStatus, 'refunded');
});

const day = 86400000;
const voucherData = (extra) => ({ discountType: 'percent', discountValue: 10, startDate: new Date(Date.now() - day), endDate: new Date(Date.now() + day), ...extra });

test('trang voucher công khai chỉ hiện voucher đang dùng được', async () => {
  await Voucher.create([
    voucherData({ code: 'DANGDUNG', usageLimit: 10, usedCount: 2 }),
    voucherData({ code: 'KHONGGIOIHAN' }),
    voucherData({ code: 'HETHAN', startDate: new Date(Date.now() - 3 * day), endDate: new Date(Date.now() - day) }),
    voucherData({ code: 'CHUABATDAU', startDate: new Date(Date.now() + day), endDate: new Date(Date.now() + 2 * day) }),
    voucherData({ code: 'HETLUOT', usageLimit: 5, usedCount: 5 }),
    voucherData({ code: 'DATAT', isActive: false }),
    voucherData({ code: 'MARIENG', isPublic: false })
  ]);
  const res = await as(customer).get('/vouchers');
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.data.map((voucher) => voucher.code).sort(), ['DANGDUNG', 'KHONGGIOIHAN']);
  assert.ok(res.body.data.every((voucher) => !('usedCount' in voucher) && !('usageLimit' in voucher)), 'không lộ số lượt nội bộ');

  // Khách vãng lai thấy ưu đãi nhưng không thấy mã.
  const guest = await api.request('GET', '/vouchers');
  assert.equal(guest.status, 200);
  assert.equal(guest.body.data.length, 2);
  assert.ok(guest.body.data.every((voucher) => !voucher.code));
});

test('kiểm tra voucher cho giỏ dùng đúng luật tạo đơn và làm tròn tiền giảm', async () => {
  const me = as(customer);
  await Product.updateOne({ _id: product._id }, { $set: { price: 33333 } });
  await me.post('/carts/items', { product: String(product._id), quantity: 1 });
  await Voucher.create(voucherData({ code: 'GIAM15', discountValue: 15 }));

  const quote = await me.post('/vouchers/quote', { code: ' giam15 ' });
  assert.equal(quote.status, 200, JSON.stringify(quote.body));
  assert.equal(quote.body.data.subtotal, 33333);
  assert.equal(quote.body.data.discountAmount, 5000, '15% của 33.333 = 4.999,95 → làm tròn 5.000');
  assert.equal(quote.body.data.shippingFee, 30000);
  assert.equal(quote.body.data.totalAmount, 33333 - 5000 + 30000);

  const addressId = await addressFor(customer);
  const order = (await me.post('/orders', { addressId, paymentMethod: 'cod', voucherCode: 'GIAM15' })).body.data;
  assert.equal(order.discountAmount, quote.body.data.discountAmount);
  assert.equal(order.totalAmount, quote.body.data.totalAmount);
});

test('kiểm tra voucher: báo đơn tối thiểu, mã sai, giỏ rỗng, và chặn admin/khách chưa đăng nhập', async () => {
  const me = as(customer);
  await Voucher.create(voucherData({ code: 'TOITHIEU', minOrderValue: 1000000 }));
  assert.equal((await me.post('/vouchers/quote', { code: 'TOITHIEU' })).status, 400, 'giỏ rỗng');

  await me.post('/carts/items', { product: String(product._id), quantity: 1 });
  const minOrder = await me.post('/vouchers/quote', { code: 'TOITHIEU' });
  assert.equal(minOrder.status, 400);
  assert.match(minOrder.body.message, /tối thiểu/);
  assert.equal((await me.post('/vouchers/quote', { code: 'KHONGCO' })).status, 400);
  assert.equal((await me.post('/vouchers/quote', {})).status, 400);

  const admin = await createUserWithToken('admin');
  assert.equal((await as(admin).post('/vouchers/quote', { code: 'TOITHIEU' })).status, 403);
  assert.equal((await api.request('POST', '/vouchers/quote', { body: { code: 'TOITHIEU' } })).status, 401);
});

test('khách chỉnh sửa địa chỉ nhận hàng khi đơn pending/confirmed; chặn sai dữ liệu, người khác và đơn đang giao/đã hủy', async () => {
  const admin = await createUserWithToken('admin');
  const stranger = await createUserWithToken('customer');
  const order = await placeOrder(customer);

  // Sửa trực tiếp khi pending
  const direct = await as(customer).patch(`/orders/${order._id}/shipping-address`, {
    recipientName: 'Trần Thị B',
    phone: '0987654321',
    province: 'Thành phố Hà Nội',
    ward: 'Phường Hoàn Kiếm',
    streetAddress: '20 Hàng Đào'
  });
  assert.equal(direct.status, 200, JSON.stringify(direct.body));
  assert.equal(direct.body.data.shippingAddress.recipientName, 'Trần Thị B');
  assert.equal(direct.body.data.shippingAddress.province, 'Thành phố Hà Nội');

  // Sai dữ liệu -> 400
  const invalid = await as(customer).patch(`/orders/${order._id}/shipping-address`, {
    recipientName: 'B',
    phone: '123',
    province: 'Thành phố Hà Nội',
    ward: 'Phường Hoàn Kiếm',
    streetAddress: '20 Hàng Đào'
  });
  assert.equal(invalid.status, 400);

  // Khách khác -> 403
  const forbidden = await as(stranger).patch(`/orders/${order._id}/shipping-address`, addressBody);
  assert.equal(forbidden.status, 403);

  // Đổi bằng addressId khi đơn đã confirmed -> 200
  assert.equal((await as(admin).patch(`/admin/orders/${order._id}`, { status: 'confirmed' })).status, 200);
  const altAddressId = await addressFor(customer, { recipientName: 'Lê Văn C', streetAddress: '99 Lê Lợi' });
  const byId = await as(customer).patch(`/orders/${order._id}/shipping-address`, { addressId: altAddressId });
  assert.equal(byId.status, 200, JSON.stringify(byId.body));
  assert.equal(byId.body.data.shippingAddress.recipientName, 'Lê Văn C');

  // Đơn đang giao -> 400
  assert.equal((await as(admin).patch(`/admin/orders/${order._id}`, { status: 'shipping' })).status, 200);
  const whenShipping = await as(customer).patch(`/orders/${order._id}/shipping-address`, addressBody);
  assert.equal(whenShipping.status, 400);
});
