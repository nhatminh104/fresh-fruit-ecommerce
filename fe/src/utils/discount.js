import { formatCurrency } from './formatCurrency';

// Phần trăm Đang giảm giá so với Giá gốc; null nếu không giảm.
export function discountPercent(product) {
  if (!product?.originalPrice || product.originalPrice <= product.price) return null;
  return Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100);
}

// Mức trần của voucher phần trăm: "tối đa 50.000 ₫"; null nếu không có (voucher cố định không có trần).
export const voucherCap = (voucher) =>
  voucher.discountType === 'percent' && voucher.maxDiscount > 0 ? `tối đa ${formatCurrency(voucher.maxDiscount)}` : null;

// Mức Giảm giá voucher dạng chữ: "Giảm 10%" hoặc "Giảm 50.000 ₫".
export const voucherAmount = (voucher) =>
  voucher.discountType === 'percent' ? `Giảm ${voucher.discountValue}%` : `Giảm ${formatCurrency(voucher.discountValue)}`;
