import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  password: { type: String, required: true, select: false },
  phone: { type: String, trim: true },
  avatar: String,
  role: { type: String, enum: ['customer', 'admin'], default: 'customer', index: true },
  // deleted: Admin xóa mềm (deletedAt); như blocked, không đăng nhập được.
  status: { type: String, enum: ['active', 'inactive', 'blocked', 'deleted'], default: 'active', index: true },
  deletedAt: Date,
  passwordResetTokenHash: { type: String, select: false },
  passwordResetExpiresAt: { type: Date, select: false },
  // Dấu ghi nội bộ để tuần tự hóa transaction đụng tới cùng người dùng (xem users/user.lock.js).
  concurrencyGuardAt: { type: Date, select: false }
}, { timestamps: true, collection: 'users' });

userSchema.virtual('name').get(function () { return this.fullName; });
userSchema.set('toJSON', {
  virtuals: true,
  transform: (_, ret) => {
    delete ret.password;
    delete ret.passwordResetTokenHash;
    delete ret.passwordResetExpiresAt;
    return ret;
  }
});
export default mongoose.model('User', userSchema);
