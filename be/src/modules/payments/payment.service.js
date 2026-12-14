import mongoose from 'mongoose';
import Payment from './payment.model.js';
import Order from '../orders/order.model.js';
import { ApiError } from '../../utils/ApiError.js';
import { inTransaction } from '../../utils/transaction.js';
import { PREPAID_METHODS } from '../../config/businessRules.js';
import { cancelOrder, isUnpaidOrderExpired } from '../orders/order.service.js';

// Đơn quá hạn thanh toán: recordPayment báo bằng lỗi này để createPayment hủy đơn sau khi transaction kết thúc.
class PaymentExpiredError extends Error {}
const EXPIRED_MESSAGE = 'Đơn hàng đã quá hạn thanh toán và đã bị hủy, vui lòng đặt lại';

export async function createPayment({ userId, orderId, method, amount }) {
  if (!mongoose.isValidObjectId(orderId)) throw new ApiError(400, 'Mã đơn hàng không hợp lệ');
  if (!Order.paymentMethods.includes(method)) throw new ApiError(400, 'Phương thức thanh toán không được hỗ trợ');

  try {
    return await inTransaction((session) => recordPayment({ userId, orderId, method, amount }, session));
  } catch (error) {
    if (error instanceof PaymentExpiredError) {
      // Hủy ngay như job tự hủy (hoàn Tồn kho, lượt Voucher), không chờ tới lần quét kế tiếp.
      await cancelOrder({ orderId }).catch((cancelError) => {
        if (!(cancelError instanceof ApiError)) throw cancelError;
      });
      throw new ApiError(400, EXPIRED_MESSAGE);
    }
    if (error?.code === 11000) {
      throw new ApiError(409, 'Giao dịch thanh toán đang được xử lý hoặc đơn hàng đã được thanh toán');
    }
    throw error;
  }
}

async function recordPayment({ userId, orderId, method, amount }, session) {
  const order = await Order.findById(orderId).session(session);

  if (!order) throw new ApiError(404, 'Không tìm thấy đơn hàng');
  if (userId && String(order.user) !== String(userId)) {
    throw new ApiError(403, 'Bạn không có quyền thanh toán đơn hàng này');
  }
  if (order.status === 'cancelled') {
    throw new ApiError(400, 'Đơn hàng đã bị hủy, không thể thanh toán');
  }
  if (order.paymentStatus === 'paid') {
    throw new ApiError(400, 'Đơn hàng đã được thanh toán');
  }
  // Đơn trả trước (Thanh toán mock) chỉ thanh toán khi còn chờ xác nhận; trả tiền xong đơn mới sang confirmed.
  const prepaid = PREPAID_METHODS.includes(method);
  if (prepaid && order.status !== 'pending') {
    throw new ApiError(400, 'Đơn hàng không còn ở trạng thái chờ xác nhận, không thể thanh toán');
  }

  if (prepaid && isUnpaidOrderExpired(order)) throw new PaymentExpiredError();

  if (order.paymentMethod !== method) {
    throw new ApiError(400, 'Phương thức thanh toán không khớp với đơn hàng');
  }
  if (amount !== undefined && Number(amount) !== order.totalAmount) {
    throw new ApiError(400, 'Số tiền thanh toán không khớp với đơn hàng');
  }

  const existing = await Payment.findOne({ order: order._id }).session(session);
  if (existing && existing.status === 'paid') {
    throw new ApiError(400, 'Đơn hàng đã được thanh toán');
  }
  // Retry an toàn: payment failed -> thử lại; payment pending cùng method -> idempotent.
  if (existing && existing.status === 'pending') {
    if (existing.method === method) return existing;
    throw new ApiError(409, 'Giao dịch thanh toán cho đơn hàng này đã tồn tại');
  }
  if (existing && existing.status === 'refunded') {
    throw new ApiError(409, 'Giao dịch thanh toán đã được hoàn tiền, không thể thanh toán lại');
  }

  // Thanh toán mock là cổng giả lập: trả tiền thành công ngay.
  const status = prepaid ? 'paid' : 'pending';

  let payment;
  if (existing) {
    // existing.status === 'failed' -> ghi đè thành lần thử mới
    payment = await Payment.findByIdAndUpdate(
      existing._id,
      { $set: { method, status, amount: order.totalAmount } },
      { new: true, session }
    );
  } else {
    [payment] = await Payment.create([{ order: order._id, method, status, amount: order.totalAmount }], { session });
  }

  await Order.updateOne({ _id: order._id }, { $set: { paymentStatus: status, ...(prepaid ? { status: 'confirmed', paidAt: new Date() } : {}) } }, { session });

  return payment;
}
