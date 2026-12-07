import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

process.env.JWT_SECRET = 'fresh-fruit-test-secret';
process.env.SEED_PASSWORD_SALT = 'fresh-fruit-test-salt';

const { default: app } = await import('../src/app.js');
import User from '../src/modules/users/user.model.js';
import AuthSession from '../src/modules/auth/auth.model.js';
import { detectImageType } from '../src/modules/uploads/upload.service.js';
import { testDatabaseUri } from './helpers/db.js';
import { startTestServer, createUserWithToken } from './helpers/http.js';

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32, 1)]);
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(32, 2)]);
const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP'), Buffer.alloc(32, 3)]);

let api;
let adminToken;
let customerToken;
const upload = (body, { token = adminToken, type = 'image/png' } = {}) =>
  fetch(`${api.base}/admin/uploads`, { method: 'POST', headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), 'content-type': type }, body }).then(async (r) => ({
    status: r.status,
    body: await r.json().catch(() => null),
  }));
const origin = () => api.base.replace(/\/api$/, '');
// Ảnh lưu trong database (GridFS, bucket "images").
const imageFiles = () => mongoose.connection.db.collection('images.files');

before(async () => {
  await mongoose.connect(testDatabaseUri('fresh-fruit-test-uploads'));
  await mongoose.connection.dropDatabase();
  api = await startTestServer(app);
  ({ token: adminToken } = await createUserWithToken('admin'));
  ({ token: customerToken } = await createUserWithToken('customer'));
});

after(async () => {
  await api.close();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('nhận diện ảnh theo nội dung file, không theo tên hay Content-Type', () => {
  assert.equal(detectImageType(PNG), 'png');
  assert.equal(detectImageType(JPG), 'jpg');
  assert.equal(detectImageType(WEBP), 'webp');
  assert.equal(detectImageType(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>')), null);
  assert.equal(detectImageType(Buffer.alloc(4)), null);
  assert.equal(detectImageType({}), null);
});

test('admin tải ảnh lên: lưu vào database tên ngẫu nhiên, trả đường dẫn /uploads/images/... và tải về được', async () => {
  const res = await upload(PNG);
  assert.equal(res.status, 201);
  assert.match(res.body.data.url, /^\/uploads\/images\/[0-9a-f-]{36}\.png$/);
  const saved = await imageFiles().findOne({ filename: res.body.data.url.split('/').pop() });
  assert.equal(saved?.length, PNG.length);

  const served = await fetch(`${origin()}${res.body.data.url}`);
  assert.equal(served.status, 200);
  assert.equal(served.headers.get('content-type'), 'image/png');
  assert.equal(served.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(served.headers.get('cache-control'), 'public, max-age=31536000, immutable');
  assert.deepEqual(Buffer.from(await served.arrayBuffer()), PNG);

  // Đuôi file theo nội dung thật: JPG gửi kèm Content-Type image/png vẫn lưu là .jpg.
  const jpg = await upload(JPG, { type: 'image/png' });
  assert.match(jpg.body.data.url, /\.jpg$/);
  assert.equal((await fetch(`${origin()}${jpg.body.data.url}`)).headers.get('content-type'), 'image/jpeg');
  assert.match((await upload(WEBP, { type: 'image/webp' })).body.data.url, /\.webp$/);
});

test('tải ảnh: file không phải ảnh bị từ chối 400, không lưu gì', async () => {
  const before = await imageFiles().countDocuments();
  const fake = await upload(Buffer.from('<html><script>alert(1)</script></html>'), { type: 'image/png' });
  assert.equal(fake.status, 400);
  assert.equal(fake.body.message, 'Chỉ nhận ảnh JPG, PNG hoặc WebP');
  const wrongType = await upload(PNG, { type: 'text/html' });
  assert.equal(wrongType.status, 400, 'Content-Type không phải ảnh thì không đọc body');
  const empty = await upload(Buffer.alloc(0));
  assert.equal(empty.status, 400);
  assert.equal(await imageFiles().countDocuments(), before);
});

test('tải ảnh: quá 5MB trả 413', async () => {
  const big = Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]);
  const res = await upload(big);
  assert.equal(res.status, 413);
  assert.equal(res.body.message, 'Dữ liệu gửi lên vượt quá dung lượng cho phép');
});

test('tải ảnh: khách hàng bị 403, chưa đăng nhập bị 401', async () => {
  assert.equal((await upload(PNG, { token: customerToken })).status, 403);
  assert.equal((await upload(PNG, { token: null })).status, 401);
});

test('chỉ phục vụ ảnh đã lưu có tên hợp lệ; không đọc file trên ổ đĩa', async () => {
  assert.equal((await fetch(`${origin()}/uploads/images/khong-co.png`)).status, 404);
  assert.equal((await fetch(`${origin()}/uploads/images/0396c792-2ecb-49fc-881d-bc56423bfb82.jpg`)).status, 404, 'tên hợp lệ nhưng chưa có');
  assert.equal((await fetch(`${origin()}/uploads/images/..%2f..%2fpackage.json`)).status, 404);
  assert.equal((await fetch(`${origin()}/uploads/package.json`)).status, 404);
});
