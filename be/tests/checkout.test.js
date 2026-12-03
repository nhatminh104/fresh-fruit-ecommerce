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

const addressBody = { recipientName: 'Nguyễn Văn A', phone: '0901234567', province: 'Hồ Chí Minh', district: 'Quận 1', ward: 'Bến Nghé', streetAddress: '1 Nguyễn Huệ' };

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
