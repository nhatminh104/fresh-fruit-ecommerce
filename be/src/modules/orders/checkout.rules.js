// Luật Checkout dùng chung cho tạo đơn và kiểm tra Voucher (POST /vouchers/quote):
// cùng một giỏ phải cho cùng kết quả ở cả hai nơi.
import Product from '../products/product.model.js';
import Voucher from '../vouchers/voucher.model.js';
import Order from './order.model.js';
import { ApiError } from '../../utils/ApiError.js';
import { sellableFilter } from '../products/sellable.js';
import { assertVoucherUsable } from './pricing.js';
import { MAX_QUANTITY_PER_ITEM, limitedByStock, maxQuantityFor } from '../../config/businessRules.js';

// Lỗi vượt giới hạn số lượng, nói rõ là do tồn kho hay do trần 50 mỗi sản phẩm.
// Hết hàng lúc đặt đơn là xung đột (409); lúc thêm vào giỏ là dữ liệu nhập không hợp lệ (400).
export function quantityLimitError(product, { stockStatus = 409 } = {}) {
  return limitedByStock(product.stock)
    ? new ApiError(stockStatus, `Sản phẩm ${product.name} không đủ tồn kho (chỉ còn ${product.stock} ${product.unit || 'sản phẩm'})`)
    : new ApiError(400, `Mỗi sản phẩm chỉ được đặt tối đa ${MAX_QUANTITY_PER_ITEM} trong một đơn`);
}

const normalizeVoucherCode = (code) => (typeof code === 'string' ? code.trim().toUpperCase() : '');

// Gộp các dòng trùng sản phẩm (cộng dồn số lượng) rồi đối chiếu với sản phẩm đang bán và tồn kho.
export async function buildOrderLines(cartItems = [], session = null) {
  const requested = new Map();
  for (const item of cartItems) {
    const id = String(item.product?._id ?? item.product);
    requested.set(id, (requested.get(id) || 0) + item.quantity);
  }
  if (!requested.size) throw new ApiError(400, 'Giỏ hàng không có sản phẩm. Nếu bạn vừa đặt hàng, hãy kiểm tra trong Đơn hàng của tôi.');

  const products = await Product.find(await sellableFilter({ _id: { $in: [...requested.keys()] } }, session)).session(session).lean();
  if (products.length !== requested.size) {
    throw new ApiError(400, 'Một hoặc nhiều sản phẩm trong giỏ không còn kinh doanh, vui lòng xóa khỏi giỏ hàng');
  }

  return products.map((product) => {
    const quantity = requested.get(String(product._id));
    if (quantity > maxQuantityFor(product.stock)) throw quantityLimitError(product);
    return {
      product: product._id,
      productName: product.name,
      image: product.images?.[0],
      unit: product.unit,
      price: product.price,
      quantity,
      subtotal: product.price * quantity
    };
  });
}

// Voucher dùng được cho khách này với tạm tính này: còn hạn, đủ đơn tối thiểu, còn lượt chung
// và (nếu voucher có perUserLimit) khách chưa dùng quá số lần đó (đếm đơn chưa hủy). Trong transaction tạo đơn, việc $inc usedCount
// trên cùng document voucher làm hai đơn đồng thời của cùng khách xung đột ghi, nên phép đếm không bị race.
export async function resolveVoucher(code, userId, subtotal, session = null) {
  const normalized = normalizeVoucherCode(code);
  if (!normalized) throw new ApiError(400, 'Vui lòng nhập mã giảm giá');
  const voucher = await Voucher.findOne({ code: normalized, isActive: true }).session(session);
  assertVoucherUsable(voucher, subtotal);

  const { perUserLimit } = voucher;
  if (!perUserLimit) return voucher;
  const usedByUser = await Order.countDocuments({ user: userId, voucher: voucher._id, status: { $ne: 'cancelled' } }).session(session);
  if (usedByUser >= perUserLimit) {
    throw new ApiError(400, perUserLimit === 1 ? 'Bạn đã sử dụng mã giảm giá này' : `Mỗi khách chỉ dùng mã này tối đa ${perUserLimit} lần`);
  }
  return voucher;
}
