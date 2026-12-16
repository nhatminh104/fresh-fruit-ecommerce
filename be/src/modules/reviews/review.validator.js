import { parseRating } from './review.service.js';

export const reviewValidator = (req, res, next) => {
  if (parseRating(req.body?.rating) === undefined) {
    return res.status(400).json({ success: false, message: 'Điểm đánh giá phải là số nguyên từ 1 đến 5' });
  }
  if (req.body?.comment !== undefined && (typeof req.body.comment !== 'string' || req.body.comment.trim().length > 1000)) {
    return res.status(400).json({ success: false, message: 'Nội dung đánh giá không hợp lệ' });
  }
  next();
};
