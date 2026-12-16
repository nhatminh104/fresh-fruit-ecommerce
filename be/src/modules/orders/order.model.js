import mongoose from 'mongoose';
import { ORDER_STATUS_TRANSITIONS } from '../../config/businessRules.js';

const PAYMENT_METHODS = ['cod', 'mock'];

const addressSchema = new mongoose.Schema({ recipientName: String, phone: String, province: String, district: String, ward: String, streetAddress: String }, { _id: false });
const itemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true }, productName: { type: String, required: true }, image: String,
  unit: { type: String, required: true }, price: { type: Number, required: true, min: 0 }, quantity: { type: Number, required: true, min: 1, validate: Number.isInteger }, subtotal: { type: Number, required: true, min: 0 }
}, { _id: false });
const schema = new mongoose.Schema({
  orderCode: { type: String, required: true, unique: true }, user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, idempotencyKey: { type: String, trim: true, maxlength: 120 }, items: { type: [itemSchema], required: true, validate: (v) => v.length > 0 },
  shippingAddress: { type: addressSchema, required: true }, subtotal: { type: Number, required: true, min: 0 }, discountAmount: { type: Number, min: 0, default: 0 }, shippingFee: { type: Number, min: 0, default: 0 }, totalAmount: { type: Number, required: true, min: 0 },
  voucher: { type: mongoose.Schema.Types.ObjectId, ref: 'Voucher' }, paymentMethod: { type: String, enum: PAYMENT_METHODS, default: 'cod' }, paymentStatus: { type: String, enum: ['pending', 'paid', 'failed', 'refunded'], default: 'pending' },
  status: { type: String, enum: Object.keys(ORDER_STATUS_TRANSITIONS), default: 'pending', index: true }, note: { type: String, trim: true, maxlength: 500 }, cancelledAt: Date,
  // shippedAt: Admin chuyển sang đang giao; deliveredAt: khách xác nhận đã nhận (hoặc tự xác nhận sau AUTO_RECEIVE_DAYS);
  // returnedAt: khách trả hàng lúc đang giao (đơn vẫn là `cancelled`); paidAt: đơn được thanh toán (mốc tính Doanh thu).
  shippedAt: Date, deliveredAt: Date, returnedAt: Date, paidAt: Date,
  // Dấu vân tay nội dung yêu cầu đặt đơn (địa chỉ, voucher, phương thức): cùng idempotency key mà nội dung khác thì từ chối.
  requestFingerprint: { type: String, select: false }
}, { timestamps: true, collection: 'orders' });
schema.virtual('total').get(function () { return this.totalAmount; });
schema.set('toJSON', { virtuals: true });
schema.index({ user: 1, createdAt: -1 });
schema.index({ status: 1, shippedAt: 1 });
schema.index({ user: 1, idempotencyKey: 1 }, { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } });
schema.statics.paymentMethods = PAYMENT_METHODS;
export default mongoose.model('Order', schema);
