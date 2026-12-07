import fs from 'node:fs/promises';
import path from 'node:path';
import { gzipSync, gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { IMAGE_SUBDIR } from '../../config/uploads.js';
import { IMAGE_FILE, findImage, storeImage } from '../uploads/upload.service.js';

// Bản sao toàn bộ database trong một file (ảnh nằm trong GridFS nên đi cùng), để chuyển dữ liệu
// sang máy khác hoặc lên MongoDB Atlas mà không cần MongoDB Database Tools.
// File chứa tài khoản, địa chỉ, đơn hàng: chỉ gửi riêng, không commit (repo công khai).
const { EJSON } = mongoose.mongo.BSON;
// Phiên bản 1: ảnh nằm trong "uploads" (base64, từ thư mục be/uploads). Phiên bản 2: ảnh nằm trong collection GridFS.
export const SNAPSHOT_VERSION = 2;
const READABLE_VERSIONS = [1, 2];
// Phiên đăng nhập gắn với máy gốc, không mang theo.
export const SKIPPED_COLLECTIONS = ['auth_sessions'];
export const IMAGE_COLLECTION = 'images.files';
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

export async function createSnapshot(db) {
  const collections = {};
  for (const name of await dataCollections(db)) {
    if (SKIPPED_COLLECTIONS.includes(name)) continue;
    const collection = db.collection(name);
    const indexes = (await collection.indexes()).filter((index) => index.name !== '_id_').map(({ v, ns, ...index }) => index);
    collections[name] = { indexes, docs: await collection.find({}).toArray() };
  }
  return { version: SNAPSHOT_VERSION, createdAt: new Date(), database: db.databaseName, collections };
}

export const imageCount = (snapshot) => (snapshot.collections[IMAGE_COLLECTION]?.docs.length || 0) + Object.keys(snapshot.uploads || {}).length;

export async function writeSnapshotFile(file, snapshot) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, gzipSync(EJSON.stringify(snapshot, { relaxed: false })));
}

export async function readSnapshotFile(file) {
  const snapshot = EJSON.parse(gunzipSync(await fs.readFile(file)).toString('utf8'), { relaxed: false });
  // Đọc chế độ canonical nên số nguyên là Int32: so sánh bằng giá trị số.
  const uploadsOk = snapshot?.uploads === undefined || typeof snapshot.uploads === 'object';
  if (!READABLE_VERSIONS.includes(Number(snapshot?.version)) || typeof snapshot.collections !== 'object' || !uploadsOk) {
    throw new Error('File snapshot không đúng định dạng');
  }
  return snapshot;
}

// Chỉ nạp vào database trống; force: xóa các collection có trong snapshot trước khi nạp.
// Trả về số document đã nạp theo từng collection và số ảnh.
export async function restoreSnapshot(db, snapshot, { force = false } = {}) {
  const legacyImages = Object.keys(snapshot.uploads || {});
  const badPath = legacyImages.find((key) => !key.startsWith(`${IMAGE_SUBDIR}/`) || !IMAGE_FILE.test(key.slice(IMAGE_SUBDIR.length + 1)));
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

  // Snapshot phiên bản 1: đưa ảnh vào GridFS (bỏ qua ảnh đã có).
  for (const key of legacyImages) {
    const name = key.slice(IMAGE_SUBDIR.length + 1);
    if (!(await findImage(name, db))) await storeImage(name, Buffer.from(snapshot.uploads[key], 'base64'), db);
  }
  return { collections: counts, images: imageCount(snapshot) };
}
