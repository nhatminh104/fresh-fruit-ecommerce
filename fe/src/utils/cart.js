import { shippingFeeFor } from '../constants/shipping';

// Giỏ từ server (items[].product đã populate) → danh sách hiển thị.
// Dòng có sản phẩm đã bị xóa (populate trả null) bị bỏ qua.
export const cartItemsFromServer = (cart) =>
  (cart?.items || [])
    .filter(({ product }) => product?._id)
    .map(({ product, quantity }) => ({ ...product, id: product._id, quantity }));

export const cartSubtotal = (items = []) =>
  items.reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 0), 0);

// Tổng tiền ở Checkout. Đã kiểm tra voucher thì dùng nguyên số backend trả về
// (cùng luật với lúc tạo đơn); chưa có thì chỉ cộng phí giao hàng, không giảm giá.
export const checkoutTotals = (subtotal, quote) => {
  if (quote) {
    return {
      subtotal: quote.subtotal,
      shipping: quote.shippingFee,
      discount: quote.discountAmount,
      total: quote.totalAmount,
    };
  }
  const shipping = shippingFeeFor(subtotal);
  return { subtotal, shipping, discount: 0, total: subtotal + shipping };
};
