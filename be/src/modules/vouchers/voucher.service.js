import Voucher from './voucher.model.js';
import Cart from '../carts/cart.model.js';
import { ApiError } from '../../utils/ApiError.js';
import { assertVoucherUsable, priceOrder } from '../orders/pricing.js';

const PUBLIC_FIELDS = 'code description discountType discountValue minOrderValue maxDiscount startDate endDate usageLimit usedCount';

// Trang voucher công khai chỉ hiện voucher đang dùng được: đang bật, trong thời hạn, còn lượt.
export function listVouchers(now = new Date()) {
  return Voucher.find({
    isActive: true,
    startDate: { $lte: now },
    endDate: { $gte: now },
    $or: [{ usageLimit: { $exists: false } }, { usageLimit: null }, { $expr: { $lt: ['$usedCount', '$usageLimit'] } }]
  })
    .select(PUBLIC_FIELDS)
    .sort({ endDate: 1 })
    .lean();
}

// Kiểm tra voucher cho giỏ hiện tại bằng đúng luật tạo đơn, trả số tiền dự kiến.
export async function quoteVoucher(userId, code) {
  const normalized = typeof code === 'string' ? code.trim().toUpperCase() : '';
  if (!normalized) throw new ApiError(400, 'Vui lòng nhập mã giảm giá');

  const cart = await Cart.findOne({ user: userId }).populate({ path: 'items.product', select: 'price isActive' }).lean();
  const lines = (cart?.items || []).filter((item) => item.product?.isActive);
  if (!lines.length) throw new ApiError(400, 'Giỏ hàng không có sản phẩm');
  const subtotal = lines.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

  const voucher = await Voucher.findOne({ code: normalized, isActive: true }).lean();
  if (voucher && subtotal < (voucher.minOrderValue || 0)) {
    throw new ApiError(400, `Đơn tối thiểu để dùng mã này là ${voucher.minOrderValue.toLocaleString('vi-VN')}đ`);
  }
  assertVoucherUsable(voucher, subtotal);

  return {
    voucher: { code: voucher.code, description: voucher.description, discountType: voucher.discountType, discountValue: voucher.discountValue, minOrderValue: voucher.minOrderValue, maxDiscount: voucher.maxDiscount },
    ...priceOrder(subtotal, voucher)
  };
}
