import Category from '../categories/category.model.js';

// Sản phẩm "đang bán": bản thân đang bật VÀ thuộc Danh mục đang bật.
// Ẩn danh mục là ẩn luôn mọi sản phẩm trong đó (trang cửa hàng, giỏ hàng, wishlist, checkout).

// Id các Danh mục đang bật.
export const activeCategoryIds = (session = null) => Category.distinct('_id', { isActive: true }).session(session);

// Điều kiện truy vấn sản phẩm đang bán.
export async function sellableFilter(extra = {}, session = null) {
  return { ...extra, isActive: true, category: { $in: await activeCategoryIds(session) } };
}

// Cùng định nghĩa cho một sản phẩm đã tải về (activeIds từ activeCategoryIds).
export const isSellable = (product, activeIds) => Boolean(product.isActive) && activeIds.some((id) => String(id) === String(product.category));
