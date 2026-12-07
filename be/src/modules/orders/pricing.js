import { ApiError } from '../../utils/ApiError.js';

// Luật giá dùng chung cho Checkout (tạo đơn) và kiểm tra Voucher, để số tiền khách thấy khớp đơn thật.
export const SHIPPING_FEE = 30000;
export const FREE_SHIPPING_THRESHOLD = 500000;

export const shippingFeeFor = (subtotal) => (subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE);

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
  const raw = voucher.discountType === 'percent' ? (subtotal * voucher.discountValue) / 100 : voucher.discountValue;
  const capped = voucher.maxDiscount ? Math.min(raw, voucher.maxDiscount) : raw;
  return Math.round(Math.min(capped, subtotal));
}

export function priceOrder(subtotal, voucher) {
  const discountAmount = voucher ? discountFor(voucher, subtotal) : 0;
  const shippingFee = shippingFeeFor(subtotal);
  return { subtotal, discountAmount, shippingFee, totalAmount: Math.max(0, subtotal - discountAmount + shippingFee) };
}
