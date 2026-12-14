import mongoose from 'mongoose'; import Review from './review.model.js'; import Order from '../orders/order.model.js'; import Product from '../products/product.model.js'; import { ApiError } from '../../utils/ApiError.js';
import { isReviewableOrder } from '../../config/businessRules.js';
import { sellableFilter } from '../products/sellable.js';
import { parsePagination } from '../../utils/pagination.js';
// Đánh giá công khai = chưa bị Admin ẩn (đánh giá cũ có thể chưa có trường isHidden).
export const VISIBLE = { isHidden: { $ne: true } };
// Đánh giá công khai của một sản phẩm, mới nhất trước, theo trang (mặc định 10/trang).
export async function listReviews(productId, query = {}) {
  if (!mongoose.isValidObjectId(productId)) throw new ApiError(400, 'Mã sản phẩm không hợp lệ');
  const { page, limit, skip } = parsePagination(query, { defaultLimit: 10, maxLimit: 50 });
  const filter = { product: productId, ...VISIBLE };
  const [items, total] = await Promise.all([
    Review.find(filter).populate('user', 'fullName').sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).lean(),
    Review.countDocuments(filter)
  ]);
  return { items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

// Đánh giá mới nhất cho trang chủ: chỉ của sản phẩm đang bán (link tới trang sản phẩm phải mở được).
export async function listLatestReviews(limit = 6) {
  const sellableIds = await Product.distinct('_id', await sellableFilter());
  return Review.find({ ...VISIBLE, product: { $in: sellableIds } }).populate('user', 'fullName').populate('product', 'name images slug').sort({ createdAt: -1 }).limit(limit).lean();
}
export const listUserReviews = (userId) => Review.find({ user: userId }).populate('product', 'name images').sort({ createdAt: -1 }).lean();
// Điểm sao: số nguyên 1–5, gửi dạng số hoặc chuỗi số; true, [5]... không được tính là số.
export function parseRating(value) {
  const n = typeof value === 'number' ? value : (typeof value === 'string' && /^\s*\d+\s*$/.test(value) ? Number(value) : NaN);
  return Number.isInteger(n) && n >= 1 && n <= 5 ? n : undefined;
}

export async function createReview({ user, product, order, rating, comment }) {
  if (![user, product].every(mongoose.isValidObjectId) || (order && !mongoose.isValidObjectId(order))) {
    throw new ApiError(400, 'Thiếu thông tin người dùng hoặc sản phẩm');
  }
  const numericRating = parseRating(rating);
  if (numericRating === undefined) {
    throw new ApiError(400, 'Điểm đánh giá phải là số nguyên từ 1 đến 5');
  }
  const [targetProduct, candidateOrders, duplicate] = await Promise.all([Product.findById(product).select('_id').lean(), Order.find({ ...(order ? { _id: order } : {}), user, 'items.product': product, status: { $in: ['delivered', 'cancelled'] } }).select('status returnedAt').lean(), Review.findOne({ user, product }).select('_id').lean()]);
  if (!targetProduct) throw new ApiError(404, 'Không tìm thấy sản phẩm');
  // Lọc sơ bộ theo trạng thái trong DB, luật đầy đủ ở isReviewableOrder (dùng chung với frontend).
  const reviewableOrder = candidateOrders.find(isReviewableOrder);
  if (!reviewableOrder) throw new ApiError(403, 'Chỉ có thể đánh giá sản phẩm trong đơn đã giao hoặc đã trả hàng');
  if (duplicate) throw new ApiError(409, 'Bạn đã đánh giá sản phẩm này');
  return Review.create({ user, product, order: reviewableOrder._id, rating: numericRating, comment });
}

// Đánh giá từ thời còn duyệt trước (trường isApproved): chưa duyệt -> ẩn, đã duyệt -> hiện; bỏ trường cũ.
// Chạy lại không đổi gì (chỉ chạm bản ghi còn isApproved); server.js gọi lúc khởi động để không phải nhớ chạy tay.
export async function migrateLegacyApproval() {
  const result = await Review.collection.updateMany(
    { isApproved: { $exists: true } },
    [{ $set: { isHidden: { $ne: ['$isApproved', true] } } }, { $unset: 'isApproved' }]
  );
  return result.modifiedCount;
}
