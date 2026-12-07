import mongoose from 'mongoose';
import { CANCELLABLE_STATUSES, ORDER_STATUS_TRANSITIONS, PREPAID_METHODS } from '../../config/businessRules.js';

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
  status: { type: String, enum: Object.keys(ORDER_STATUS_TRANSITIONS), default: 'pending', index: true }, note: { type: String, trim: true, maxlength: 500 }, cancelledAt: Date
}, { timestamps: true, collection: 'orders' });
schema.virtual('total').get(function () { return this.totalAmount; });
schema.set('toJSON', { virtuals: true });
schema.index({ user: 1, createdAt: -1 });
schema.index({ user: 1, idempotencyKey: 1 }, { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } });
schema.statics.allowedTransitions = ORDER_STATUS_TRANSITIONS;
schema.statics.paymentMethods = PAYMENT_METHODS;
schema.statics.prepaidMethods = PREPAID_METHODS;
schema.statics.awaitingPrepayment = (order) => schema.statics.prepaidMethods.includes(order.paymentMethod) && order.paymentStatus !== 'paid';
schema.statics.cancellableStatuses = CANCELLABLE_STATUSES;
export default mongoose.model('Order', schema);
