// Một lần: chuyển Ngưỡng sắp hết hàng từ collection `inventories` sang Product.lowStockAt,
// rồi xóa collection `inventories` (docs/adr/0001-ton-kho-chi-nam-o-product.md).
//
//   node scripts/migrate-inventory-to-product.mjs           # chạy thử, không ghi gì
//   node scripts/migrate-inventory-to-product.mjs --apply   # sao lưu JSON, ghi Product, xóa collection
import dotenv from 'dotenv';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { connectDatabase, closeDatabase } from '../src/config/database.js';
import Product from '../src/modules/products/product.model.js';

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(here, '../../.env') });
dotenv.config({ path: path.resolve(here, '../.env') });

const apply = process.argv.includes('--apply');
const DEFAULT_THRESHOLD = 5;

async function main() {
  const db = await connectDatabase();
  console.log(`Database: ${db.name} — ${apply ? 'APPLY' : 'chạy thử (thêm --apply để ghi)'}`);

  const exists = (await mongoose.connection.db.listCollections({ name: 'inventories' }).toArray()).length > 0;
  const inventories = exists ? await mongoose.connection.db.collection('inventories').find().toArray() : [];
  const products = await Product.find().select('_id name stock lowStockAt').lean();
  const productById = new Map(products.map((product) => [String(product._id), product]));

  const updates = [];
  const orphans = [];
  const drifted = [];
  for (const item of inventories) {
    const product = productById.get(String(item.product));
    if (!product) { orphans.push(item); continue; }
    if (item.quantity !== product.stock) drifted.push({ name: product.name, inventory: item.quantity, stock: product.stock });
    const threshold = Number.isInteger(item.lowStockAt) && item.lowStockAt >= 0 ? item.lowStockAt : DEFAULT_THRESHOLD;
    if (product.lowStockAt !== threshold) updates.push({ _id: product._id, name: product.name, lowStockAt: threshold });
  }
  const missingThreshold = products.filter((product) => product.lowStockAt === undefined && !updates.some((u) => String(u._id) === String(product._id)));

  console.log(`inventories: ${exists ? inventories.length : 'không có collection'}`);
  console.log(`Product cần chuyển ngưỡng từ inventories: ${updates.length}`);
  console.log(`Product chưa có ngưỡng, đặt mặc định ${DEFAULT_THRESHOLD}: ${missingThreshold.length}`);
  console.log(`Bản ghi inventories không còn sản phẩm (bỏ qua): ${orphans.length}`);
  if (drifted.length) {
    console.log(`Lệch số lượng (chỉ báo, Product.stock được giữ làm nguồn chính): ${drifted.length}`);
    for (const item of drifted) console.log(`  - ${item.name}: inventories=${item.inventory}, Product.stock=${item.stock}`);
  }

  if (!apply) return;

  if (exists) {
    const backupDir = path.resolve(here, '../backups');
    await fs.mkdir(backupDir, { recursive: true });
    const backupFile = path.join(backupDir, `inventories-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
    await fs.writeFile(backupFile, JSON.stringify(inventories, null, 2));
    console.log(`Đã sao lưu inventories vào ${backupFile}`);
  }

  for (const update of updates) await Product.updateOne({ _id: update._id }, { $set: { lowStockAt: update.lowStockAt } });
  await Product.updateMany({ lowStockAt: { $exists: false } }, { $set: { lowStockAt: DEFAULT_THRESHOLD } });

  if (exists) {
    await mongoose.connection.db.collection('inventories').drop();
    console.log('Đã xóa collection inventories.');
  }
  console.log('Migration hoàn tất.');
}

try {
  await main();
} catch (error) {
  console.error('Migration thất bại:', error.message);
  process.exitCode = 1;
} finally {
  await closeDatabase();
}
