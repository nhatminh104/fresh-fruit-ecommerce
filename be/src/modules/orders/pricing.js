import { ApiError } from '../../utils/ApiError.js';
import { shippingFeeFor } from '../../config/businessRules.js';

// Luật giá dùng chung cho Checkout (tạo đơn) và kiểm tra Voucher, để số tiền khách thấy khớp đơn thật.
// Phí giao hàng nằm ở config/businessRules.js để frontend dùng đúng cùng một luật.

export function isVoucherUsable(voucher, subtotal, now = new Date()) {
  if (!voucher?.isActive) return false;
  if (now < voucher.startDate || now > voucher.endDate) return false;
  if (subtotal < (voucher.minOrderValue || 0)) return false;
  if (voucher.usageLimit && voucher.usedCount >= voucher.usageLimit) return false;
  return true;
}

// Voucher không dùng được thì báo lỗi; chỉ thiếu đơn tối thiểu thì nói rõ số tiền cần đạt.
export function assertVoucherUsable(voucher, subtotal, now = new Date()) {
  if (isVoucherUsable(voucher, subtotal, now)) return;
  if (isVoucherUsable(voucher, Infinity, now)) {
    throw new ApiError(400, `Đơn tối thiểu để dùng mã này là ${voucher.minOrderValue.toLocaleString('vi-VN')}đ`);
  }
  throw new ApiError(400, 'Mã giảm giá không hợp lệ hoặc không còn khả dụng');
}

// Tiền giảm làm tròn về đồng (VND không có phần lẻ), không vượt giảm tối đa và tạm tính.
export function discountFor(voucher, subtotal) {
  // Giảm tối đa chỉ áp cho voucher phần trăm; voucher cố định luôn giảm đúng số tiền đã ghi.
  if (voucher.discountType !== 'percent') return Math.round(Math.min(voucher.discountValue, subtotal));
  const raw = (subtotal * voucher.discountValue) / 100;
  // Không đặt giảm tối đa = không giới hạn. Voucher cũ lưu 0 vẫn hiểu là không giới hạn (admin giờ không nhập được 0).
  const capped = voucher.maxDiscount > 0 ? Math.min(raw, voucher.maxDiscount) : raw;
  return Math.round(Math.min(capped, subtotal));
}

export function priceOrder(subtotal, voucher) {
  const discountAmount = voucher ? discountFor(voucher, subtotal) : 0;
  const shippingFee = shippingFeeFor(subtotal);
  return { subtotal, discountAmount, shippingFee, totalAmount: Math.max(0, subtotal - discountAmount + shippingFee) };
}
