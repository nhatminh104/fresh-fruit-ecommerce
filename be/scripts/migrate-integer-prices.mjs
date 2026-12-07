// Một lần: làm tròn giá bán / giá gốc của sản phẩm cũ về số nguyên VND (schema giờ bắt buộc số nguyên,
// sản phẩm giá lẻ không sửa được qua form admin). Chỉ làm tròn, không xóa dữ liệu: làm tròn giữ nguyên thứ tự
// giá gốc/giá bán. Sản phẩm có giá gốc thấp hơn giá bán chỉ được liệt kê để admin tự sửa.
//
//   node scripts/migrate-integer-prices.mjs           # chạy thử, không ghi gì
//   node scripts/migrate-integer-prices.mjs --apply   # ghi thay đổi
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connectDatabase, closeDatabase } from '../src/config/database.js';
import Product from '../src/modules/products/product.model.js';

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(here, '../../.env') });
dotenv.config({ path: path.resolve(here, '../.env') });

const apply = process.argv.includes('--apply');
const isWhole = (value) => value == null || Number.isInteger(value);

async function main() {
  const db = await connectDatabase();
  console.log(`Database: ${db.name} — ${apply ? 'APPLY' : 'chạy thử (thêm --apply để ghi)'}`);

  const products = await Product.find().select('name price originalPrice').lean();
  const changes = products
    .filter((product) => !isWhole(product.price) || !isWhole(product.originalPrice))
    .map((product) => ({
      product,
      set: { price: Math.round(product.price), ...(product.originalPrice == null ? {} : { originalPrice: Math.round(product.originalPrice) }) }
    }));

  for (const { product, set } of changes) {
    console.log(`- ${product.name}: giá ${product.price} → ${set.price}, giá gốc ${product.originalPrice ?? '—'} → ${set.originalPrice ?? '—'}`);
  }
  console.log(`${changes.length}/${products.length} sản phẩm cần làm tròn giá.`);

  const inverted = products.filter((product) => product.originalPrice != null && product.originalPrice < product.price);
  for (const product of inverted) {
    console.log(`! ${product.name}: giá gốc ${product.originalPrice} thấp hơn giá bán ${product.price}, admin cần sửa trong trang quản trị (script không đổi).`);
  }

  if (!apply || !changes.length) return;
  for (const { product, set } of changes) await Product.updateOne({ _id: product._id }, { $set: set });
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
