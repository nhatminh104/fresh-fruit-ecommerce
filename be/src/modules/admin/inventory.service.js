import Product from '../products/product.model.js';
import { DEFAULT_LOW_STOCK_AT } from '../../config/businessRules.js';
import { ApiError } from '../../utils/ApiError.js';
import { assertObjectId } from './admin.helpers.js';

const toInventoryItem = (product) => ({
  product: { _id: product._id, name: product.name, unit: product.unit, isActive: product.isActive, images: product.images || [] },
  stock: product.stock,
  lowStockAt: product.lowStockAt ?? DEFAULT_LOW_STOCK_AT
});

export async function listInventory() {
  const products = await Product.find().select({ name: 1, stock: 1, unit: 1, isActive: 1, lowStockAt: 1, images: { $slice: 1 } }).sort({ stock: 1, name: 1 }).lean();
  return products.map(toInventoryItem);
}

// Điều chỉnh tồn kho: cộng (nhập) hoặc trừ (xuất) một lượng, không bao giờ ghi đè con số,
// để không đè lên phần đơn hàng vừa trừ cùng lúc (ADR 0001).
// adjustment/lowStockAt đã được stockAdjustmentValidator kiểm tra và chuẩn hóa thành số.
export async function adjustStock(productId, { adjustment: delta = 0, lowStockAt } = {}) {
  assertObjectId(productId, 'Mã sản phẩm');
  const update = {};
  if (delta !== 0) update.$inc = { stock: delta };
  if (lowStockAt !== undefined) update.$set = { lowStockAt };

  const filter = { _id: productId, ...(delta < 0 ? { stock: { $gte: -delta } } : {}) };
  const product = await Product.findOneAndUpdate(filter, update, { new: true, runValidators: true }).select({ name: 1, stock: 1, unit: 1, isActive: 1, lowStockAt: 1, images: { $slice: 1 } }).lean();
  if (!product) {
    const exists = await Product.exists({ _id: productId });
    if (!exists) throw new ApiError(404, 'Không tìm thấy sản phẩm');
    throw new ApiError(409, 'Không thể xuất nhiều hơn số lượng đang tồn kho');
  }
  return toInventoryItem(product);
}
