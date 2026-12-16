// Sản phẩm và danh mục.
import Category from '../categories/category.model.js';
import Product from '../products/product.model.js';
import Order from '../orders/order.model.js';
import Review from '../reviews/review.model.js';
import Cart from '../carts/cart.model.js';
import Wishlist from '../wishlists/wishlist.model.js';
import { inTransaction } from '../../utils/transaction.js';
import { ApiError } from '../../utils/ApiError.js';
import { assertObjectId, deleteUnused, findOr404, isEmpty, pickFilledFields, buildFieldUpdate } from './admin.helpers.js';

export const listProducts = () => Product.find().populate('category', 'name slug isActive').sort({ createdAt: -1 }).lean();
export const getProduct = (productId) => findOr404(Product, productId, 'sản phẩm');
// Sản phẩm chỉ được gán vào danh mục đang bật (danh mục đã ẩn thì sản phẩm trong đó không bán được).
// Kiểu dữ liệu (ObjectId, số nguyên…) đã được admin.validator.js kiểm tra trước khi vào service.
// Chạy trong transaction ghi sản phẩm và đóng dấu lên danh mục: xóa danh mục cùng lúc thì một bên phải chạy lại,
// không để lại sản phẩm mồ côi danh mục.
async function assertCategoryUsable(categoryId, session) {
  const category = await Category.findByIdAndUpdate(categoryId, { $currentDate: { concurrencyGuardAt: true } }, { session, timestamps: false }).select('isActive').lean();
  if (!category) throw new ApiError(400, 'Danh mục không tồn tại');
  if (category.isActive === false) throw new ApiError(400, 'Danh mục đã bị ẩn, hãy chọn danh mục khác');
}

// Giá gốc (nếu có) là giá trước giảm nên không được thấp hơn giá bán.
function assertPricing({ price, originalPrice }) {
  const bothSet = [price, originalPrice].every((value) => value !== undefined && !isEmpty(value));
  if (bothSet && Number(originalPrice) < Number(price)) {
    throw new ApiError(400, 'Giá gốc không được thấp hơn giá bán');
  }
}

const PRODUCT_FIELDS = ['name', 'slug', 'description', 'category', 'price', 'originalPrice', 'unit', 'origin', 'images', 'isFeatured', 'isActive'];

export async function createProduct(payload) {
  assertPricing(payload);
  return inTransaction(async (session) => {
    await assertCategoryUsable(payload.category, session);
    const [product] = await Product.create([pickFilledFields(payload, [...PRODUCT_FIELDS, 'stock', 'lowStockAt'])], { session });
    return product;
  });
}
// Tồn kho chỉ thay đổi qua Điều chỉnh tồn kho (adjustStock) hoặc đơn hàng, không ghi đè ở đây.
export async function updateProduct(productId, payload) {
  if (payload.stock !== undefined) throw new ApiError(400, 'Dùng màn hình Tồn kho để điều chỉnh số lượng');
  const existing = await Product.findById(assertObjectId(productId, 'Mã sản phẩm')).select('category price originalPrice').lean();
  if (!existing) throw new ApiError(404, 'Không tìm thấy sản phẩm');
  // Chỉ kiểm tra khi giá thật sự đổi: sản phẩm cũ có giá gốc < giá bán vẫn bật/tắt, sửa tên… được (form luôn gửi lại giá).
  const priceChanged = ['price', 'originalPrice'].some((field) => payload[field] !== undefined && !isEmpty(payload[field]) && Number(payload[field]) !== existing[field]);
  if (priceChanged) assertPricing({ price: payload.price ?? existing.price, originalPrice: payload.originalPrice !== undefined ? payload.originalPrice : existing.originalPrice });
  // Chỉ kiểm tra khi đổi danh mục: sửa sản phẩm đang nằm trong danh mục đã ẩn vẫn được.
  const categoryChanged = payload.category !== undefined && String(payload.category) !== String(existing.category);
  return inTransaction(async (session) => {
    if (categoryChanged) await assertCategoryUsable(payload.category, session);
    const product = await Product.findByIdAndUpdate(existing._id, buildFieldUpdate(payload, PRODUCT_FIELDS), { new: true, runValidators: true, session });
    if (!product) throw new ApiError(404, 'Không tìm thấy sản phẩm');
    return product;
  });
}
// Sản phẩm đã có Đơn hàng hoặc Đánh giá thì chỉ ẩn được (GLOSSARY: Sản phẩm). Xóa thì gỡ khỏi Giỏ hàng và Wishlist của khách.
export const deleteProduct = (productId) => deleteUnused(Product, productId, 'sản phẩm', {
  references: [
    [Order, { 'items.product': productId }, 'Sản phẩm đã có trong đơn hàng nên không xóa được, hãy ẩn sản phẩm'],
    [Review, { product: productId }, 'Sản phẩm đã có đánh giá nên không xóa được, hãy ẩn sản phẩm']
  ],
  cleanup: async (id, session) => {
    await Cart.updateMany({ 'items.product': id }, { $pull: { items: { product: id } } }, { session });
    await Wishlist.updateMany({ products: id }, { $pull: { products: id } }, { session });
  }
});

export const listCategories = () => Category.find().sort({ name: 1 }).lean();
export const getCategory = (categoryId) => findOr404(Category, categoryId, 'danh mục');
export async function createCategory(payload) { return Category.create(pickFilledFields(payload, ['name', 'slug', 'description', 'image', 'isActive'])); }
export async function updateCategory(categoryId, payload) {
  const category = await Category.findByIdAndUpdate(assertObjectId(categoryId, 'Mã danh mục'), buildFieldUpdate(payload, ['name', 'slug', 'description', 'image', 'isActive']), { new: true, runValidators: true });
  if (!category) throw new ApiError(404, 'Không tìm thấy danh mục');
  return category;
}
// Danh mục còn Sản phẩm (kể cả đã ẩn) thì không xóa được: sản phẩm luôn phải thuộc một danh mục.
export const deleteCategory = (categoryId) => deleteUnused(Category, categoryId, 'danh mục', {
  references: [[Product, { category: categoryId }, 'Danh mục còn sản phẩm nên không xóa được, hãy chuyển sản phẩm sang danh mục khác hoặc ẩn danh mục']]
});
