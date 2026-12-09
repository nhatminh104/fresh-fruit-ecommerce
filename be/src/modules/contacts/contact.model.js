import mongoose from 'mongoose';

// Yêu cầu liên hệ của Khách hàng gửi từ trang Liên hệ; Admin trả lời ngay trên yêu cầu (GLOSSARY: Liên hệ).
const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  subject: { type: String, required: true, trim: true, maxlength: 200 },
  message: { type: String, required: true, trim: true, maxlength: 2000 },
  reply: { type: String, trim: true, maxlength: 2000 },
  repliedAt: Date,
  repliedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true, collection: 'contacts' });
schema.index({ createdAt: -1 });
export default mongoose.model('Contact', schema);
