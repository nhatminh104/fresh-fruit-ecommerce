import Review from '../reviews/review.model.js';
import { ApiError } from '../../utils/ApiError.js';
import { assertObjectId } from './admin.helpers.js';

export const listReviews = () => Review.find().populate('user', 'fullName email').populate('product', 'name images').sort({ createdAt: -1 }).lean();
// Ẩn / hiện lại đánh giá; isHidden đã được reviewVisibilityValidator chuẩn hóa về boolean.
export async function updateReview(reviewId, isHidden) {
  const review = await Review.findByIdAndUpdate(assertObjectId(reviewId, 'Mã đánh giá'), { $set: { isHidden: Boolean(isHidden) } }, { new: true });
  if (!review) throw new ApiError(404, 'Không tìm thấy đánh giá');
  return review;
}
export async function deleteReview(reviewId) { const result = await Review.findByIdAndDelete(assertObjectId(reviewId, 'Mã đánh giá')); if (!result) throw new ApiError(404, 'Không tìm thấy đánh giá'); return { deleted: true }; }
