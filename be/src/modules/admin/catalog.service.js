// Sản phẩm và danh mục.
import mongoose from 'mongoose';
import Category from '../categories/category.model.js';
import Product from '../products/product.model.js';
import { ApiError } from '../../utils/ApiError.js';
import { assertObjectId, assertThreshold, findOr404, pick, toUpdate } from './admin.helpers.js';

export const listProducts = () => Product.find().populate('category', 'name slug').sort({ createdAt: -1 }).lean();
export const getProduct = (productId) => findOr404(Product, productId, 'sản phẩm');
async function assertCategoryExists(categoryId) {
  if (categoryId === undefined || categoryId === null || categoryId === '') return;
  if (!mongoose.isValidObjectId(categoryId)) throw new ApiError(400, 'Danh mục không hợp lệ');
  const category = await Category.findById(categoryId).select('_id').lean();
  if (!category) throw new ApiError(400, 'Danh mục không tồn tại');
}

export async function createProduct(payload) {
  if (payload.stock !== undefined) {
    const stock = Number(payload.stock);
    if (!Number.isInteger(stock) || stock < 0) throw new ApiError(400, 'Tồn kho phải là số nguyên không âm');
  }
  if (payload.lowStockAt !== undefined) assertThreshold(payload.lowStockAt);
  await assertCategoryExists(payload.category);
  return Product.create(pick(payload, ['name', 'slug', 'description', 'category', 'price', 'originalPrice', 'unit', 'origin', 'images', 'stock', 'lowStockAt', 'isFeatured', 'isActive']));
}
// Tồn kho chỉ thay đổi qua Điều chỉnh tồn kho (adjustStock) hoặc đơn hàng, không ghi đè ở đây.
export async function updateProduct(productId, payload) {
  if (payload.stock !== undefined) throw new ApiError(400, 'Dùng màn hình Tồn kho để điều chỉnh số lượng');
  await assertCategoryExists(payload.category);
  const product = await Product.findByIdAndUpdate(assertObjectId(productId, 'Mã sản phẩm'), toUpdate(payload, ['name', 'slug', 'description', 'category', 'price', 'originalPrice', 'unit', 'origin', 'images', 'isFeatured', 'isActive']), { new: true, runValidators: true });
  if (!product) throw new ApiError(404, 'Không tìm thấy sản phẩm');
  return product;
}
export async function archiveProduct(productId) {
  return updateProduct(productId, { isActive: false });
}

export const listCategories = () => Category.find().sort({ name: 1 }).lean();
export const getCategory = (categoryId) => findOr404(Category, categoryId, 'danh mục');
export async function createCategory(payload) { return Category.create(pick(payload, ['name', 'slug', 'description', 'image', 'isActive'])); }
export async function updateCategory(categoryId, payload) {
  const category = await Category.findByIdAndUpdate(assertObjectId(categoryId, 'Mã danh mục'), toUpdate(payload, ['name', 'slug', 'description', 'image', 'isActive']), { new: true, runValidators: true });
  if (!category) throw new ApiError(404, 'Không tìm thấy danh mục');
  return category;
}
export async function archiveCategory(categoryId) { return updateCategory(categoryId, { isActive: false }); }
