import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true }, slug: { type: String, required: true, unique: true, lowercase: true, trim: true, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/ },
  description: { type: String, trim: true }, image: String, isActive: { type: Boolean, default: true, index: true },
  // Dấu khóa: ghi khi gán Sản phẩm vào danh mục để xung đột ghi với lệnh xóa danh mục chạy cùng lúc.
  concurrencyGuardAt: { type: Date, select: false }
}, { timestamps: true, collection: 'categories' });
export default mongoose.model('Category', schema);
