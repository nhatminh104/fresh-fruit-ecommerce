import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import mongoose from 'mongoose';
import { createSnapshot, writeSnapshotFile, readSnapshotFile, restoreSnapshot, isDatabaseEmpty } from '../src/modules/snapshot/snapshot.service.js';
import { testDatabaseUri } from './helpers/db.js';

// Hai database test: nguồn và đích; ảnh ở thư mục tạm, không đụng be/uploads.
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'fresh-fruit-snapshot-'));
const sourceUploads = path.join(temp, 'source');
const targetUploads = path.join(temp, 'target');
const snapshotFile = path.join(temp, 'db-snapshot', 'fresh-fruit.backup.gz');
const IMAGE = '0396c792-2ecb-49fc-881d-bc56423bfb82.jpg';
const IMAGE_BYTES = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);

let source;
let target;
const productId = new mongoose.Types.ObjectId();
const createdAt = new Date('2026-11-20T08:30:00Z');

before(async () => {
  source = await mongoose.createConnection(testDatabaseUri('fresh-fruit-test-snapshot-source')).asPromise();
  target = await mongoose.createConnection(testDatabaseUri('fresh-fruit-test-snapshot-target')).asPromise();
  await source.dropDatabase();
  await target.dropDatabase();
  await source.db.collection('products').createIndex({ slug: 1 }, { unique: true });
  await source.db.collection('products').insertOne({ _id: productId, slug: 'xoai-cat-hoa-loc', price: 85000, rating: 4.5, images: [`/uploads/images/${IMAGE}`], createdAt });
  await source.db.collection('orders').insertOne({ orderCode: 'FF-001', items: [{ product: productId, quantity: 2 }] });
  await source.db.collection('auth_sessions').insertOne({ token: 'phien-dang-nhap' });
  fs.mkdirSync(path.join(sourceUploads, 'images'), { recursive: true });
  fs.writeFileSync(path.join(sourceUploads, 'images', IMAGE), IMAGE_BYTES);
  fs.writeFileSync(path.join(sourceUploads, 'images', 'ghi-chu.txt'), 'không phải ảnh tải lên');
});
after(async () => {
  await source.dropDatabase();
  await target.dropDatabase();
  await source.close();
  await target.close();
  fs.rmSync(temp, { recursive: true, force: true });
});

test('sao lưu rồi nạp vào database trống: giữ nguyên document, kiểu dữ liệu, index và ảnh', async () => {
  const snapshot = await createSnapshot(source.db, sourceUploads);
  assert.deepEqual(Object.keys(snapshot.collections).sort(), ['orders', 'products'], 'không mang theo auth_sessions');
  assert.deepEqual(Object.keys(snapshot.uploads), [`images/${IMAGE}`], 'chỉ lấy file ảnh tải lên');
  await writeSnapshotFile(snapshotFile, snapshot);

  assert.equal(await isDatabaseEmpty(target.db), true);
  const result = await restoreSnapshot(target.db, await readSnapshotFile(snapshotFile), targetUploads);
  assert.deepEqual(result, { collections: { orders: 1, products: 1 }, images: 1 });
  assert.equal(await isDatabaseEmpty(target.db), false);

  const product = await target.db.collection('products').findOne({ _id: productId });
  assert.ok(product._id instanceof mongoose.Types.ObjectId);
  assert.ok(product.createdAt instanceof Date);
  assert.equal(product.createdAt.getTime(), createdAt.getTime());
  assert.equal(product.price, 85000);
  assert.equal(product.rating, 4.5);
  const order = await target.db.collection('orders').findOne({ orderCode: 'FF-001' });
  assert.ok(order.items[0].product.equals(productId));

  const slugIndex = (await target.db.collection('products').indexes()).find((index) => index.name === 'slug_1');
  assert.equal(slugIndex?.unique, true);
  await assert.rejects(target.db.collection('products').insertOne({ slug: 'xoai-cat-hoa-loc' }), /duplicate key/);
  assert.deepEqual(fs.readFileSync(path.join(targetUploads, 'images', IMAGE)), IMAGE_BYTES);
});

test('database đã có dữ liệu: từ chối nạp đè; --force xóa rồi nạp lại', async () => {
  const snapshot = await readSnapshotFile(snapshotFile);
  await target.db.collection('products').insertOne({ slug: 'them-tren-may-dich' });
  await assert.rejects(restoreSnapshot(target.db, snapshot, targetUploads), /đã có dữ liệu/);
  assert.equal(await target.db.collection('products').countDocuments(), 2, 'không đụng dữ liệu đang có');

  await restoreSnapshot(target.db, snapshot, targetUploads, { force: true });
  assert.equal(await target.db.collection('products').countDocuments(), 1);
});

test('collection rỗng (Mongoose đã tạo index) vẫn tính là database trống', async () => {
  await target.dropDatabase();
  await target.db.collection('users').createIndex({ email: 1 }, { unique: true });
  assert.equal(await isDatabaseEmpty(target.db), true);
  const result = await restoreSnapshot(target.db, await readSnapshotFile(snapshotFile), targetUploads);
  assert.equal(result.collections.products, 1);
});

test('từ chối snapshot có đường dẫn ảnh ra ngoài thư mục ảnh', async () => {
  await target.dropDatabase();
  for (const key of ['images/../../server.js', '../uploads/x.jpg', 'images/khong-phai-uuid.jpg', 'images/0396c792-2ecb-49fc-881d-bc56423bfb82.svg']) {
    await assert.rejects(restoreSnapshot(target.db, { collections: {}, uploads: { [key]: 'AA==' } }, targetUploads), /Đường dẫn ảnh không hợp lệ/);
  }
  assert.equal(fs.existsSync(path.join(temp, 'server.js')), false);
});

test('file không phải snapshot: báo sai định dạng', async () => {
  const bad = path.join(temp, 'bad.gz');
  await writeSnapshotFile(bad, { version: 99 });
  await assert.rejects(readSnapshotFile(bad), /không đúng định dạng/);
});
