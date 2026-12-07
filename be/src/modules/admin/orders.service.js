import Order from '../orders/order.model.js';
import Payment from '../payments/payment.model.js';
import { ApiError } from '../../utils/ApiError.js';
import { cancelOrder, withRefund } from '../orders/order.service.js';
import { assertObjectId } from './admin.helpers.js';
import { inTransaction } from '../../utils/transaction.js';

export const listOrders = () => Order.find().populate('user', 'fullName email').sort({ createdAt: -1 }).lean();
export async function getOrder(orderId) { const order = await Order.findById(assertObjectId(orderId, 'Mã đơn hàng')).populate('user', 'fullName email').lean(); if (!order) throw new ApiError(404, 'Không tìm thấy đơn hàng'); return withRefund(order); }
// Đổi Trạng thái đơn có điều kiện trên trạng thái hiện tại (compare-and-swap) trong một transaction:
// nếu khách vừa hủy đơn, admin không thể "hồi sinh" đơn đó.
export async function updateOrder(orderId, status) {
  assertObjectId(orderId, 'Mã đơn hàng');
  if (status === 'cancelled') return cancelOrder({ orderId });
  const fromStatuses = Object.keys(Order.allowedTransitions).filter((from) => Order.allowedTransitions[from].includes(status));
  if (!fromStatuses.length) throw new ApiError(400, 'Không thể chuyển đơn hàng sang trạng thái này');

  return inTransaction(async (session) => {
    const current = await Order.findById(orderId).session(session).lean();
    if (!current) throw new ApiError(404, 'Không tìm thấy đơn hàng');
    if (!fromStatuses.includes(current.status)) throw new ApiError(400, 'Không thể chuyển đơn hàng sang trạng thái này');
    // Đơn trả trước (Thanh toán mock) phải được thanh toán trước khi cửa hàng xác nhận/giao.
    if (Order.awaitingPrepayment(current)) {
      throw new ApiError(400, 'Đơn Thanh toán mock chưa được khách trả tiền, chưa thể xác nhận hoặc giao');
    }
    const prepaid = Order.prepaidMethods.includes(current.paymentMethod);

    const codDelivered = status === 'delivered' && current.paymentMethod === 'cod';
    const updated = await Order.findOneAndUpdate(
      { _id: orderId, status: current.status, ...(prepaid ? { paymentStatus: 'paid' } : {}) },
      { $set: { status, ...(codDelivered ? { paymentStatus: 'paid' } : {}) } },
      { new: true, session }
    );
    if (!updated) throw new ApiError(409, 'Đơn hàng vừa thay đổi trạng thái, vui lòng tải lại');

    if (codDelivered) {
      // COD có thể chưa từng tạo Payment -> upsert để Order/Payment luôn nhất quán
      await Payment.findOneAndUpdate(
        { order: updated._id },
        { $set: { status: 'paid' }, $setOnInsert: { order: updated._id, method: 'cod', amount: updated.totalAmount } },
        { upsert: true, new: true, session }
      );
    }
    return updated;
  });
}
