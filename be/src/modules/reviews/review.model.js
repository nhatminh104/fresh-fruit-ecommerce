import mongoose from 'mongoose';
// Đánh giá hiển thị công khai ngay khi gửi; Admin ẩn (isHidden) hoặc xóa đánh giá vi phạm.
const schema = new mongoose.Schema({ user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true }, order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' }, rating: { type: Number, required: true, min: 1, max: 5, validate: Number.isInteger }, comment: { type: String, trim: true, maxlength: 1000 }, isHidden: { type: Boolean, default: false } }, { timestamps: true, collection: 'reviews' });
schema.index({ product: 1, createdAt: -1 }); schema.index({ user: 1, product: 1 }, { unique: true });
export default mongoose.model('Review', schema);
