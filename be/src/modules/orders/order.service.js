import mongoose from 'mongoose';
import crypto from 'node:crypto';
import Order from './order.model.js';
import Product from '../products/product.model.js';
import Voucher from '../vouchers/voucher.model.js';
import Cart from '../carts/cart.model.js';
import Payment from '../payments/payment.model.js';
import Address from '../addresses/address.model.js';
import { ApiError } from '../../utils/ApiError.js';
import { priceOrder } from './pricing.js';
import { buildOrderLines, resolveVoucher } from './checkout.rules.js';
import { inTransaction } from '../../utils/transaction.js';
import { CANCELLABLE_STATUSES, CUSTOMER_RESPONSE_STATUS, EDITABLE_SHIPPING_ADDRESS_STATUSES, PREPAID_METHODS, UNPAID_ORDER_TTL_MINUTES } from '../../config/businessRules.js';

const UNPAID_ORDER_TTL_MS = UNPAID_ORDER_TTL_MINUTES * 60 * 1000;

// Địa giới 2 cấp (Tỉnh/Thành phố -> Phường/Xã): Quận/Huyện chỉ còn ở địa chỉ lưu trước khi đổi, chụp lại nếu có.
const addressFields = ['recipientName', 'phone', 'province', 'ward', 'streetAddress'];

// Địa chỉ giao hàng: bản chụp một địa chỉ trong Sổ địa chỉ của chính khách hàng tại lúc Checkout.
async function snapshotAddress(user, addressId, session) {
  if (!mongoose.isValidObjectId(addressId)) throw new ApiError(400, 'Vui lòng chọn địa chỉ giao hàng');
  const address = await Address.findOne({ _id: addressId, user }).session(session).lean();
  if (!address) throw new ApiError(404, 'Không tìm thấy địa chỉ giao hàng trong sổ địa chỉ của bạn');
  const snapshot = Object.fromEntries(addressFields.map((field) => [field, String(address[field] || '').trim()]));
  if (addressFields.some((field) => !snapshot[field])) throw new ApiError(400, 'Địa chỉ giao hàng chưa đầy đủ');
  const district = String(address.district || '').trim();
  return district ? { ...snapshot, district } : snapshot;
}

const assertOrderId = (orderId) => {
  if (!mongoose.isValidObjectId(orderId)) throw new ApiError(400, 'Mã đơn hàng không hợp lệ');
};

export const listOrders = (userId) => Order.find({ user: userId }).sort({ createdAt: -1 }).lean();

// Đơn đã hoàn tiền kèm thời điểm và số tiền hoàn (lưu trên Thanh toán) để trang chi tiết đơn hiển thị.
export async function withRefund(order) {
  if (order.paymentStatus !== 'refunded') return order;
  const payment = await Payment.findOne({ order: order._id }).select('refundedAt refundedAmount').lean();
  return payment?.refundedAt ? { ...order, refund: { amount: payment.refundedAmount, refundedAt: payment.refundedAt } } : order;
}

export async function findOrder(userId, orderId) {
  assertOrderId(orderId);
  const order = await Order.findById(orderId).lean();
  if (!order) throw new ApiError(404, 'Không tìm thấy đơn hàng');
  if (userId && String(order.user) !== String(userId)) {
    throw new ApiError(403, 'Bạn không có quyền truy cập đơn hàng này');
  }
  return withRefund(order);
}

// Chạy trong transaction: lỗi ở bất kỳ sản phẩm nào sẽ hủy toàn bộ thay đổi.
async function reserveStock(orderItems, session) {
  for (const item of orderItems) {
    const result = await Product.updateOne(
      { _id: item.product, isActive: true, stock: { $gte: item.quantity } },
      { $inc: { stock: -item.quantity, soldCount: item.quantity } },
      { session }
    );
    if (result.modifiedCount !== 1) {
      throw new ApiError(409, `Sản phẩm ${item.productName} không đủ tồn kho`);
    }
  }
}

async function releaseStock(orderItems, session) {
  for (const item of orderItems) {
    await Product.updateOne(
      { _id: item.product },
      { $inc: { stock: item.quantity, soldCount: -item.quantity } },
      { session }
    );
  }
}

const normalizeIdempotencyKey = (key) => (typeof key === 'string' && key.trim() ? key.trim().slice(0, 120) : undefined);

async function findDuplicateOrder(user, idempotencyKey) {
  let duplicate = await Order.findOne({ user, idempotencyKey }).lean();
  if (!duplicate) {
    await new Promise((resolve) => setTimeout(resolve, 50));
    duplicate = await Order.findOne({ user, idempotencyKey }).lean();
  }
  return duplicate;
}

export async function createOrder(input) {
  const idempotencyKey = normalizeIdempotencyKey(input.idempotencyKey);
  if (idempotencyKey) {
    const existing = await Order.findOne({ user: input.user, idempotencyKey }).lean();
    if (existing) return existing;
  }
  try {
    return await inTransaction((session) => placeOrder(input, idempotencyKey, session));
  } catch (error) {
    // Request trùng idempotency key chạy song song: request thua gặp duplicate key hoặc giỏ đã bị
    // request thắng xóa. Nếu đơn của key này đã tồn tại thì trả đơn đó.
    if (idempotencyKey) {
      const duplicate = await findDuplicateOrder(input.user, idempotencyKey);
      if (duplicate) return duplicate;
    }
    throw error;
  }
}

// Checkout: Đơn hàng luôn là toàn bộ Giỏ hàng trên server tại thời điểm đặt (GLOSSARY: Checkout).
async function placeOrder(input, idempotencyKey, session) {
  const { user, addressId, voucherCode, paymentMethod = 'cod', note } = input;
  if (!mongoose.isValidObjectId(user)) throw new ApiError(400, 'Người dùng không hợp lệ');

  const shippingAddress = await snapshotAddress(user, addressId, session);
  const cart = await Cart.findOne({ user }).session(session).lean();
  const orderItems = await buildOrderLines(cart?.items, session);
  const subtotal = orderItems.reduce((sum, item) => sum + item.subtotal, 0);

  const voucher = voucherCode ? await resolveVoucher(voucherCode, user, subtotal, session) : undefined;
  const { discountAmount, shippingFee, totalAmount } = priceOrder(subtotal, voucher);

  await reserveStock(orderItems, session);

  if (voucher) {
    const voucherResult = await Voucher.updateOne(
      { _id: voucher._id, isActive: true, ...(voucher.usageLimit ? { usedCount: { $lt: voucher.usageLimit } } : {}) },
      { $inc: { usedCount: 1 } },
      { session }
    );
    if (voucherResult.modifiedCount !== 1) {
      throw new ApiError(409, 'Mã giảm giá vừa hết lượt sử dụng');
    }
  }

  const [createdOrder] = await Order.create([{
    orderCode: `FF-${Date.now()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
    user,
    ...(idempotencyKey ? { idempotencyKey } : {}),
    items: orderItems,
    shippingAddress,
    subtotal,
    discountAmount,
    shippingFee,
    totalAmount,
    voucher: voucher?._id,
    paymentMethod,
    note
  }], { session });
  await Cart.updateOne({ user }, { $set: { items: [] } }, { session });
  return createdOrder;
}

// Đọc đơn trong transaction; có userId thì đơn phải là của chính khách đó.
async function loadOrderForUpdate({ orderId, userId, session, forbiddenMessage }) {
  const order = await Order.findById(orderId).session(session);
  if (!order) throw new ApiError(404, 'Không tìm thấy đơn hàng');
  if (userId && String(order.user) !== String(userId)) throw new ApiError(403, forbiddenMessage);
  return order;
}

// Hai cách kết thúc đơn bằng `cancelled`: Hủy đơn (trước khi giao) và Trả hàng (lúc đang giao, ghi returnedAt).
const ENDINGS = {
  cancel: { from: CANCELLABLE_STATUSES, forbidden: 'Bạn không có quyền hủy đơn hàng này', wrongStatus: 'Đơn hàng ở trạng thái hiện tại không thể hủy' },
  return: { from: [CUSTOMER_RESPONSE_STATUS], forbidden: 'Bạn không có quyền trả đơn hàng này', wrongStatus: 'Chỉ trả được đơn hàng đang giao', stamp: 'returnedAt' }
};

// Hủy đơn trong một transaction: đổi trạng thái có điều kiện (compare-and-swap), hoàn Tồn kho và lượt Voucher
// đúng một lần, hoàn tiền giả lập nếu đơn đã thanh toán. requireUnpaid: chỉ hủy đơn chưa thanh toán.
async function cancelInTransaction({ orderId, userId, requireUnpaid, ending = ENDINGS.cancel }) {
  assertOrderId(orderId);
  return inTransaction(async (session) => {
    const existing = await loadOrderForUpdate({ orderId, userId, session, forbiddenMessage: ending.forbidden });
    if (existing.status === 'cancelled') {
      throw new ApiError(400, 'Đơn hàng đã được hủy trước đó');
    }
    if (!ending.from.includes(existing.status)) {
      throw new ApiError(400, ending.wrongStatus);
    }
    if (requireUnpaid && existing.paymentStatus === 'paid') {
      throw new ApiError(400, 'Đơn hàng đã thanh toán, vui lòng liên hệ cửa hàng để hủy');
    }

    const now = new Date();
    const order = await Order.findOneAndUpdate(
      { _id: orderId, status: { $in: ending.from }, ...(requireUnpaid ? { paymentStatus: { $ne: 'paid' } } : {}) },
      {
        $set: {
          status: 'cancelled',
          cancelledAt: now,
          ...(ending.stamp ? { [ending.stamp]: now } : {}),
          // Đơn chưa thanh toán giữ nguyên trạng thái thanh toán: hủy không phải là thanh toán thất bại.
          ...(existing.paymentStatus === 'paid' ? { paymentStatus: 'refunded' } : {})
        }
      },
      { session, new: true }
    );
    if (!order) {
      throw new ApiError(409, 'Đơn hàng vừa thay đổi trạng thái, vui lòng tải lại');
    }

    await releaseStock(order.items, session);
    if (order.voucher) {
      await Voucher.updateOne({ _id: order.voucher, usedCount: { $gt: 0 } }, { $inc: { usedCount: -1 } }, { session });
    }
    if (order.paymentStatus === 'refunded') {
      // Hoàn tiền giả lập (mock): hoàn đủ số đã trả, ghi lại thời điểm.
      await Payment.updateOne(
        { order: order._id },
        [{ $set: { status: 'refunded', refundedAt: order.cancelledAt, refundedAmount: '$amount' } }],
        { session }
      );
    }
    return order;
  });
}

// Khách hủy đơn của mình (chỉ đơn chưa thanh toán) hoặc Admin hủy bất kỳ đơn còn hủy được
// (đơn đã thanh toán chuyển sang hoàn tiền). GLOSSARY: Hủy đơn.
export function cancelOrder({ userId, orderId }) {
  return cancelInTransaction({ orderId, userId, requireUnpaid: Boolean(userId) });
}

// Khách từ chối nhận đơn đang giao (GLOSSARY: Trả hàng): đơn chuyển `đã hủy` như Hủy đơn
// (hoàn Tồn kho, lượt Voucher, hoàn tiền nếu đã trả trước) và được đánh dấu đã trả hàng.
export function returnOrder({ userId, orderId }) {
  return cancelInTransaction({ orderId, userId, requireUnpaid: false, ending: ENDINGS.return });
}

// Khách xác nhận đã nhận đơn đang giao -> `đã giao`. Đơn COD được ghi nhận đã thanh toán lúc này.
export async function receiveOrder({ userId, orderId }) {
  assertOrderId(orderId);
  return inTransaction(async (session) => {
    const current = await loadOrderForUpdate({ orderId, userId, session, forbiddenMessage: 'Bạn không có quyền cập nhật đơn hàng này' });
    if (current.status !== CUSTOMER_RESPONSE_STATUS) throw new ApiError(400, 'Chỉ xác nhận đã nhận được đơn hàng đang giao');

    const codDelivered = current.paymentMethod === 'cod';
    const updated = await Order.findOneAndUpdate(
      { _id: orderId, status: CUSTOMER_RESPONSE_STATUS },
      { $set: { status: 'delivered', deliveredAt: new Date(), ...(codDelivered ? { paymentStatus: 'paid' } : {}) } },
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

// Khách chỉnh sửa địa chỉ giao hàng khi đơn chưa bắt đầu giao (pending / confirmed).
export async function updateOrderShippingAddress({ userId, orderId, addressId, recipientName, phone, province, ward, streetAddress }) {
  assertOrderId(orderId);
  return inTransaction(async (session) => {
    const current = await loadOrderForUpdate({ orderId, userId, session, forbiddenMessage: 'Bạn không có quyền cập nhật đơn hàng này' });
    if (!EDITABLE_SHIPPING_ADDRESS_STATUSES.includes(current.status)) {
      throw new ApiError(400, 'Chỉ có thể chỉnh sửa địa chỉ khi đơn hàng chưa được giao');
    }

    const shippingAddress = addressId
      ? await snapshotAddress(userId, addressId, session)
      : {
          recipientName: String(recipientName).trim(),
          phone: String(phone).trim(),
          province: String(province).trim(),
          ward: String(ward).trim(),
          streetAddress: String(streetAddress).trim()
        };

    const updated = await Order.findOneAndUpdate(
      { _id: orderId, status: { $in: EDITABLE_SHIPPING_ADDRESS_STATUSES } },
      { $set: { shippingAddress } },
      { new: true, session }
    );
    if (!updated) throw new ApiError(409, 'Đơn hàng vừa thay đổi trạng thái, vui lòng tải lại');
    return updated;
  });
}

// Hủy các đơn trả trước (Thanh toán mock) quá hạn mà chưa thanh toán, ở mọi trạng thái còn hủy được
// (kể cả đơn cũ đã lỡ được xác nhận khi chưa trả tiền). server.js gọi định kỳ; trả số đơn đã hủy.
export async function expireUnpaidOrders(now = new Date()) {
  const stale = await Order.find({
    paymentMethod: { $in: PREPAID_METHODS },
    paymentStatus: { $ne: 'paid' },
    status: { $in: CANCELLABLE_STATUSES },
    createdAt: { $lt: new Date(now.getTime() - UNPAID_ORDER_TTL_MS) }
  }).select('_id').lean();
  let cancelled = 0;
  for (const { _id } of stale) {
    try {
      await cancelInTransaction({ orderId: String(_id), requireUnpaid: true });
      cancelled += 1;
    } catch (error) {
      // Lỗi nghiệp vụ (đơn vừa được thanh toán/đổi trạng thái giữa chừng) là bình thường; lỗi khác thì ghi log.
      if (!(error instanceof ApiError)) console.error(`Tự hủy đơn ${_id} thất bại:`, error);
    }
  }
  return cancelled;
}
