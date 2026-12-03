import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

process.env.JWT_SECRET = 'fresh-fruit-test-secret';
process.env.SEED_PASSWORD_SALT = 'fresh-fruit-test-salt';

const { default: app } = await import('../src/app.js');
import Category from '../src/modules/categories/category.model.js';
import Product from '../src/modules/products/product.model.js';
import Review from '../src/modules/reviews/review.model.js';
import { testDatabaseUri } from './helpers/db.js';
import { startTestServer, createUserWithToken } from './helpers/http.js';

let api;
let fruits;
let gifts;
const products = {};

before(async () => {
  await mongoose.connect(testDatabaseUri('fresh-fruit-test-catalog-account'));
  await Promise.all([Product.syncIndexes(), Category.syncIndexes()]);
  fruits = await Category.create({ name: 'Trái cây', slug: 'trai-cay' });
  gifts = await Category.create({ name: 'Giỏ quà', slug: 'gio-qua' });
  const base = { unit: 'kg', origin: 'VN', stock: 10 };
  const rows = [
    ['cam', { name: 'Cam sành', category: fruits._id, price: 40000, soldCount: 5 }],
    ['tao', { name: 'Táo Envy', category: fruits._id, price: 120000, soldCount: 50, isFeatured: true }],
    ['nho', { name: 'Nho mẫu đơn', category: fruits._id, price: 300000, soldCount: 20 }],
    ['gio', { name: 'Giỏ quà Tết', category: gifts._id, price: 800000, soldCount: 1, isFeatured: true }],
    ['ngung', { name: 'Sầu riêng ngừng bán', category: fruits._id, price: 150000, isActive: false }]
  ];
  for (const [key, data] of rows) {
    products[key] = await Product.create({ ...base, slug: key, ...data });
  }
  api = await startTestServer(app);
});

after(async () => {
  await api.close();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

const names = (response) => response.body.data.items.map((item) => item.slug);

// ---------- Refresh token ----------

test('làm mới phiên: mỗi lần đổi ra refresh token mới, token cũ không dùng lại được', async () => {
  const email = `refresh-${Date.now()}@example.com`;
  const registered = await api.request('POST', '/auth/register', {
    body: { fullName: 'Khách Refresh', email, password: 'Refresh123', confirmPassword: 'Refresh123' }
  });
  assert.equal(registered.status, 201);
  const first = registered.body.data.refreshToken;

  const rotated = await api.request('POST', '/auth/refresh', { body: { refreshToken: first } });
  assert.equal(rotated.status, 200);
  const second = rotated.body.data.refreshToken;
  assert.ok(rotated.body.data.accessToken, 'trả access token mới');
  assert.notEqual(second, first, 'refresh token phải đổi sau mỗi lần làm mới');

  const reused = await api.request('POST', '/auth/refresh', { body: { refreshToken: first } });
  assert.equal(reused.status, 401, 'refresh token đã dùng bị từ chối');

  const me = await api.request('GET', '/auth/me', { token: rotated.body.data.accessToken });
  assert.equal(me.status, 200, 'access token mới dùng được');

  const third = await api.request('POST', '/auth/refresh', { body: { refreshToken: second } });
  assert.equal(third.status, 200, 'token mới nhất vẫn làm mới được');
  assert.notEqual(third.body.data.refreshToken, second, 'làm mới liên tiếp trong cùng một giây vẫn ra token khác');
  const reusedSecond = await api.request('POST', '/auth/refresh', { body: { refreshToken: second } });
  assert.equal(reusedSecond.status, 401);

  await api.request('POST', '/auth/logout', { body: { refreshToken: third.body.data.refreshToken } });
  const afterLogout = await api.request('POST', '/auth/refresh', { body: { refreshToken: third.body.data.refreshToken } });
  assert.equal(afterLogout.status, 401, 'đăng xuất thu hồi phiên');
});

test('làm mới phiên: token sai định dạng hoặc là access token bị từ chối', async () => {
  const garbage = await api.request('POST', '/auth/refresh', { body: { refreshToken: 'khong-phai-jwt' } });
  assert.equal(garbage.status, 401);
  const { token: accessToken } = await createUserWithToken('customer');
  const wrongType = await api.request('POST', '/auth/refresh', { body: { refreshToken: accessToken } });
  assert.equal(wrongType.status, 401);
});

// ---------- Lọc sản phẩm ----------

test('danh sách sản phẩm chỉ gồm sản phẩm đang bán; chi tiết sản phẩm ngừng bán trả 404', async () => {
  const all = await api.request('GET', '/products');
  assert.equal(all.status, 200);
  assert.deepEqual(new Set(names(all)), new Set(['cam', 'tao', 'nho', 'gio']));
  assert.equal(all.body.data.pagination.total, 4);

  assert.equal((await api.request('GET', `/products/${products.ngung._id}`)).status, 404);
  assert.equal((await api.request('GET', '/products/ngung')).status, 404);
  assert.equal((await api.request('GET', '/products/tao')).status, 200, 'tìm được theo slug');
});

test('lọc theo khoảng giá, danh mục, nổi bật và tìm theo tên', async () => {
  const range = await api.request('GET', '/products?minPrice=100000&maxPrice=300000&sort=price_asc');
  assert.deepEqual(names(range), ['tao', 'nho'], 'giá trong khoảng, gồm cả hai đầu');

  const byCategory = await api.request('GET', '/products?category=gio-qua');
  assert.deepEqual(names(byCategory), ['gio']);
  const byCategoryId = await api.request('GET', `/products?category=${fruits._id}&sort=price_asc`);
  assert.deepEqual(names(byCategoryId), ['cam', 'tao', 'nho']);
  const unknown = await api.request('GET', '/products?category=khong-co');
  assert.equal(unknown.body.data.pagination.total, 0);

  const featured = await api.request('GET', '/products?featured=true&sort=price_asc');
  assert.deepEqual(names(featured), ['tao', 'gio']);

  const search = await api.request('GET', `/products?search=${encodeURIComponent('táo')}`);
  assert.deepEqual(names(search), ['tao']);

  const inverted = await api.request('GET', '/products?minPrice=500000&maxPrice=100000');
  assert.equal(inverted.status, 400, 'khoảng giá ngược bị từ chối');
});

test('sắp xếp và phân trang', async () => {
  assert.deepEqual(names(await api.request('GET', '/products?sort=price_desc')), ['gio', 'nho', 'tao', 'cam']);
  assert.deepEqual(names(await api.request('GET', '/products?sort=popular')), ['tao', 'nho', 'cam', 'gio']);

  const page2 = await api.request('GET', '/products?sort=price_asc&limit=3&page=2');
  assert.deepEqual(names(page2), ['gio']);
  assert.deepEqual(page2.body.data.pagination, { page: 2, limit: 3, total: 4, totalPages: 2 });

  const capped = await api.request('GET', '/products?limit=1000');
  assert.equal(capped.body.data.pagination.limit, 50, 'limit tối đa 50');
});

// ---------- Điểm đánh giá ----------

test('danh sách và chi tiết sản phẩm kèm điểm trung bình chỉ từ đánh giá đã duyệt', async () => {
  const user = () => new mongoose.Types.ObjectId();
  await Review.create([
    { user: user(), product: products.tao._id, rating: 5, isApproved: true },
    { user: user(), product: products.tao._id, rating: 4, isApproved: true },
    { user: user(), product: products.tao._id, rating: 4, isApproved: true },
    { user: user(), product: products.tao._id, rating: 1, isApproved: false }
  ]);
  const list = await api.request('GET', '/products?sort=price_asc');
  const bySlug = Object.fromEntries(list.body.data.items.map((item) => [item.slug, item.rating]));
  assert.deepEqual(bySlug.tao, { average: 4.3, count: 3 }, 'đánh giá chưa duyệt không được tính; làm tròn 1 chữ số');
  assert.deepEqual(bySlug.cam, { average: null, count: 0 }, 'chưa có đánh giá thì không có điểm');

  const detail = await api.request('GET', '/products/tao');
  assert.deepEqual(detail.body.data.rating, { average: 4.3, count: 3 });
  await Review.deleteMany({ product: products.tao._id });
});

// ---------- Wishlist ----------

test('wishlist: thêm hai lần vẫn một mục, bỏ thích thì gỡ khỏi danh sách', async () => {
  const { token } = await createUserWithToken('customer');
  const add = () => api.request('POST', '/wishlists/items', { token, body: { product: String(products.tao._id) } });
  assert.equal((await add()).status, 201);
  const again = await add();
  assert.equal(again.status, 201);
  assert.equal(again.body.data.products.length, 1, 'không thêm trùng');

  await api.request('POST', '/wishlists/items', { token, body: { product: String(products.cam._id) } });
  const removed = await api.request('DELETE', `/wishlists/items/${products.tao._id}`, { token });
  assert.equal(removed.status, 200);
  assert.deepEqual(removed.body.data.products.map((p) => p.slug), ['cam']);

  const list = await api.request('GET', '/wishlists', { token });
  assert.deepEqual(list.body.data.products.map((p) => p.slug), ['cam']);
});

test('wishlist: không thêm được sản phẩm ngừng bán; sản phẩm ngừng bán sau đó bị ẩn', async () => {
  const { token } = await createUserWithToken('customer');
  const stopped = await api.request('POST', '/wishlists/items', { token, body: { product: String(products.ngung._id) } });
  assert.equal(stopped.status, 404);
  const invalid = await api.request('POST', '/wishlists/items', { token, body: { product: 'abc' } });
  assert.equal(invalid.status, 400);

  const temp = await Product.create({ name: 'Ổi tạm', slug: `oi-${Date.now()}`, category: fruits._id, price: 20000, unit: 'kg', origin: 'VN', stock: 1 });
  await api.request('POST', '/wishlists/items', { token, body: { product: String(temp._id) } });
  await Product.updateOne({ _id: temp._id }, { isActive: false });
  const list = await api.request('GET', '/wishlists', { token });
  assert.equal(list.body.data.products.length, 0, 'sản phẩm ngừng bán không hiện trong wishlist');
  await Product.deleteOne({ _id: temp._id });
});

test('wishlist chỉ dành cho khách hàng đã đăng nhập', async () => {
  assert.equal((await api.request('GET', '/wishlists')).status, 401);
  const { token } = await createUserWithToken('admin');
  assert.equal((await api.request('GET', '/wishlists', { token })).status, 403);
});
