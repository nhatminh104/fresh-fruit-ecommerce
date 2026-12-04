import fs from 'node:fs/promises';
import path from 'node:path';
import { gzipSync, gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { IMAGE_SUBDIR } from '../../config/uploads.js';

// Bản sao database + ảnh tải lên trong một file, để chuyển dữ liệu sang máy khác (không cần MongoDB Database Tools).
// File chứa tài khoản, địa chỉ, đơn hàng: chỉ gửi riêng, không commit (repo công khai).
const { EJSON } = mongoose.mongo.BSON;
export const SNAPSHOT_VERSION = 1;
// Phiên đăng nhập gắn với máy gốc, không mang theo.
export const SKIPPED_COLLECTIONS = ['auth_sessions'];
const IMAGE_FILE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/;
const BATCH_SIZE = 1000;
// Vị trí mặc định: db-snapshot/ ở root repo (đã gitignore).
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
export const DEFAULT_SNAPSHOT_FILE = path.join(repoRoot, 'db-snapshot', 'fresh-fruit.backup.gz');

async function dataCollections(db) {
  const collections = await db.listCollections({ type: 'collection' }, { nameOnly: true }).toArray();
  return collections.map((c) => c.name).filter((name) => !name.startsWith('system.')).sort();
}

// Database "trống" khi không collection nào có document (collection rỗng do Mongoose tạo index vẫn tính là trống).
export async function isDatabaseEmpty(db) {
  for (const name of await dataCollections(db)) {
    if (await db.collection(name).findOne({}, { projection: { _id: 1 } })) return false;
  }
  return true;
}

export async function createSnapshot(db, uploadsRoot) {
  const collections = {};
  for (const name of await dataCollections(db)) {
    if (SKIPPED_COLLECTIONS.includes(name)) continue;
    const collection = db.collection(name);
    const indexes = (await collection.indexes()).filter((index) => index.name !== '_id_').map(({ v, ns, ...index }) => index);
    collections[name] = { indexes, docs: await collection.find({}).toArray() };
  }
  const uploads = {};
  const imageDir = path.join(uploadsRoot, IMAGE_SUBDIR);
  const files = await fs.readdir(imageDir).catch((error) => (error.code === 'ENOENT' ? [] : Promise.reject(error)));
  for (const file of files.filter((name) => IMAGE_FILE.test(name)).sort()) {
    uploads[`${IMAGE_SUBDIR}/${file}`] = (await fs.readFile(path.join(imageDir, file))).toString('base64');
  }
  return { version: SNAPSHOT_VERSION, createdAt: new Date(), database: db.databaseName, collections, uploads };
}

export async function writeSnapshotFile(file, snapshot) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, gzipSync(EJSON.stringify(snapshot, { relaxed: false })));
}

export async function readSnapshotFile(file) {
  const snapshot = EJSON.parse(gunzipSync(await fs.readFile(file)).toString('utf8'), { relaxed: false });
  // Đọc chế độ canonical nên số nguyên là Int32: so sánh bằng giá trị số.
  if (Number(snapshot?.version) !== SNAPSHOT_VERSION || typeof snapshot.collections !== 'object' || typeof snapshot.uploads !== 'object') {
    throw new Error('File snapshot không đúng định dạng');
  }
  return snapshot;
}

// Chỉ nạp vào database trống; force: xóa các collection có trong snapshot trước khi nạp.
// Trả về số document đã nạp theo từng collection và số ảnh.
export async function restoreSnapshot(db, snapshot, uploadsRoot, { force = false } = {}) {
  const images = Object.keys(snapshot.uploads);
  const badPath = images.find((key) => !key.startsWith(`${IMAGE_SUBDIR}/`) || !IMAGE_FILE.test(key.slice(IMAGE_SUBDIR.length + 1)));
  if (badPath) throw new Error(`Đường dẫn ảnh không hợp lệ trong snapshot: ${badPath}`);
  if (!force && !(await isDatabaseEmpty(db))) {
    throw new Error(`Database ${db.databaseName} đã có dữ liệu, không nạp đè. Dùng --force để xóa và nạp lại.`);
  }

  const existing = new Set(await dataCollections(db));
  const counts = {};
  for (const [name, { indexes, docs }] of Object.entries(snapshot.collections)) {
    if (existing.has(name)) await db.collection(name).drop();
    const collection = await db.createCollection(name);
    if (indexes.length) await collection.createIndexes(indexes);
    for (let start = 0; start < docs.length; start += BATCH_SIZE) {
      await collection.insertMany(docs.slice(start, start + BATCH_SIZE), { ordered: true });
    }
    counts[name] = docs.length;
  }

  const imageDir = path.join(uploadsRoot, IMAGE_SUBDIR);
  await fs.mkdir(imageDir, { recursive: true });
  for (const key of images) {
    await fs.writeFile(path.join(imageDir, key.slice(IMAGE_SUBDIR.length + 1)), Buffer.from(snapshot.uploads[key], 'base64'));
  }
  return { collections: counts, images: images.length };
}
