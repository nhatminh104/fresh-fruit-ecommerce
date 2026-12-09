import mongoose from 'mongoose'; import Review from './review.model.js'; import Order from '../orders/order.model.js'; import Product from '../products/product.model.js'; import { ApiError } from '../../utils/ApiError.js';
import { isReviewableOrder } from '../../config/businessRules.js';
// Đánh giá công khai = chưa bị Admin ẩn (đánh giá cũ có thể chưa có trường isHidden).
export const VISIBLE = { isHidden: { $ne: true } };
export const listReviews = (productId) => Review.find({ product: productId, ...VISIBLE }).populate('user', 'fullName').sort({ createdAt: -1 }).lean();
export const listLatestReviews = (limit = 6) => Review.find(VISIBLE).populate('user', 'fullName').populate('product', 'name images').sort({ createdAt: -1 }).limit(limit).lean();
export const listUserReviews = (userId) => Review.find({ user: userId }).populate('product', 'name images').sort({ createdAt: -1 }).lean();
export async function createReview({ user, product, order, rating, comment }) {
  if (![user, product].every(mongoose.isValidObjectId) || (order && !mongoose.isValidObjectId(order))) {
    throw new ApiError(400, 'Thiếu thông tin người dùng hoặc sản phẩm');
  }
  const numericRating = Number(rating);
  if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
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
