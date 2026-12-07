import mongoose from 'mongoose';
import Voucher from './voucher.model.js';
import Cart from '../carts/cart.model.js';
import Order from '../orders/order.model.js';
import { priceOrder } from '../orders/pricing.js';
import { buildOrderLines, resolveVoucher } from '../orders/checkout.rules.js';

// Không trả usageLimit/usedCount: số lượt còn lại là số liệu nội bộ của cửa hàng.
const PUBLIC_FIELDS = 'code description discountType discountValue minOrderValue maxDiscount startDate endDate perUserLimit';

// Trang voucher chỉ hiện voucher công khai đang dùng được: đang bật, trong thời hạn, còn lượt.
// Mã (code) chỉ trả cho người đã đăng nhập (userId); khách vãng lai chỉ thấy ưu đãi, phải đăng nhập để lấy mã.
// Người đã đăng nhập không thấy mã mình đã dùng hết số lần cho phép (perUserLimit, đếm đơn chưa hủy như lúc đặt đơn).
export async function listVouchers({ userId = null, now = new Date() } = {}) {
  const vouchers = await Voucher.find({
    isActive: true,
    isPublic: { $ne: false },
    startDate: { $lte: now },
    endDate: { $gte: now },
    $or: [{ usageLimit: { $exists: false } }, { usageLimit: null }, { $expr: { $lt: ['$usedCount', '$usageLimit'] } }]
  })
    .select(PUBLIC_FIELDS)
    .sort({ endDate: 1 })
    .lean();
  if (!userId) return vouchers.map(({ code, ...rest }) => rest);

  const limited = vouchers.filter((voucher) => voucher.perUserLimit).map((voucher) => voucher._id);
  if (!limited.length) return vouchers;
  const usage = await Order.aggregate([
    { $match: { user: new mongoose.Types.ObjectId(String(userId)), voucher: { $in: limited }, status: { $ne: 'cancelled' } } },
    { $group: { _id: '$voucher', count: { $sum: 1 } } }
  ]);
  const usedBy = new Map(usage.map(({ _id, count }) => [String(_id), count]));
  return vouchers.filter((voucher) => !voucher.perUserLimit || (usedBy.get(String(voucher._id)) || 0) < voucher.perUserLimit);
}

// Kiểm tra voucher cho giỏ hiện tại bằng đúng luật tạo đơn (cùng hàm), trả số tiền dự kiến.
export async function quoteVoucher(userId, code) {
  const cart = await Cart.findOne({ user: userId }).lean();
  const lines = await buildOrderLines(cart?.items);
  const subtotal = lines.reduce((sum, item) => sum + item.subtotal, 0);
  const voucher = await resolveVoucher(code, userId, subtotal);

  return {
    voucher: { code: voucher.code, description: voucher.description, discountType: voucher.discountType, discountValue: voucher.discountValue, minOrderValue: voucher.minOrderValue, maxDiscount: voucher.maxDiscount },
    ...priceOrder(subtotal, voucher)
  };
}
