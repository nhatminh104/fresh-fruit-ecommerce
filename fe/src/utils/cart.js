import { maxQuantityFor, shippingFeeFor } from '../constants/businessRules';

// Giỏ từ server (items[].product đã populate) → danh sách hiển thị.
// Dòng có sản phẩm đã bị xóa (populate trả null) bị bỏ qua.
export const cartItemsFromServer = (cart) =>
  (cart?.items || [])
    .filter(({ product }) => product?._id)
    .map(({ product, quantity }) => ({ ...product, id: product._id, quantity }));

// Dòng không mua được nữa: backend đánh dấu sellable=false (sản phẩm đã tắt hoặc thuộc danh mục đã ẩn).
export const isUnsellable = (item) => item?.sellable === false;

// Dòng còn bán nhưng số lượng vượt mức mua được (Tồn kho vừa giảm sau khi khách bỏ vào giỏ).
export const exceedsStock = (item) => !isUnsellable(item) && Number(item?.quantity) > maxQuantityFor(item?.stock);

// Số lượng sau khi bấm "−": giảm một, nhưng dòng đang vượt Tồn kho thì về thẳng mức tối đa còn mua được
// (hết hàng thì về 0 = bỏ khỏi giỏ) thay vì giảm từng nấc một qua các mức backend vẫn từ chối.
export const decreasedQuantity = (item) => Math.max(0, Math.min(Number(item.quantity) - 1, maxQuantityFor(item.stock)));

// Lý do giỏ chưa thanh toán được (dòng ngừng bán hoặc vượt Tồn kho); null nếu thanh toán được.
export const checkoutBlocker = (items = []) => {
  if (items.some(isUnsellable)) return 'Giỏ có sản phẩm đã ngừng bán, hãy xóa khỏi giỏ để thanh toán.';
  if (items.some(exceedsStock)) return 'Giỏ có sản phẩm vượt số lượng còn hàng, hãy giảm số lượng để thanh toán.';
  return null;
};

// Thành tiền một dòng giỏ = đơn giá × số lượng.
export const lineSubtotal = (item) => (Number(item?.price) || 0) * (Number(item?.quantity) || 0);

export const cartSubtotal = (items = []) => items.reduce((sum, item) => sum + lineSubtotal(item), 0);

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

// Nội dung quyết định một yêu cầu đặt hàng. Giống hệt lần bấm trước (mạng lỗi, bấm đúp) thì dùng lại mã chống đặt trùng;
// sửa địa chỉ (cùng _id), ghi chú, voucher hay phương thức là yêu cầu mới, không được nhận lại đơn cũ.
export const orderSignature = ({ address, paymentMethod, voucherCode, note }) =>
  JSON.stringify([
    address?._id,
    ...['recipientName', 'phone', 'province', 'district', 'ward', 'streetAddress'].map((field) => address?.[field] || ''),
    paymentMethod,
    voucherCode || '',
    String(note || '').trim(),
  ]);

// --- Quyết định của CartContext, tách thành hàm thuần để test ---

// Chỉ Khách hàng đã đăng nhập mới có giỏ; admin gọi /carts sẽ bị 403.
export const canUseCart = ({ userId, isCustomer, hasToken }) => Boolean(userId && isCustomer && hasToken);

// Lý do chặn thêm vào giỏ: chưa đăng nhập → 'requiresAuth', không phải Khách hàng → 'notAllowed'.
export const addItemBlocker = ({ hasToken, isCustomer }) => {
  if (!hasToken) return 'requiresAuth';
  if (!isCustomer) return 'notAllowed';
  return null;
};

// Body gửi POST /carts/items: sản phẩm từ danh sách có `id`, từ server có `_id`; mặc định 1.
export const addItemPayload = (item) => ({ product: item.id || item._id, quantity: item.quantity || 1 });

// Số lượng dưới 1 nghĩa là bỏ dòng khỏi giỏ.
export const isRemoval = (quantity) => quantity < 1;

// Lỗi thao tác giỏ: ưu tiên thông báo backend (vượt tồn kho, ngừng bán...), không có thì dùng câu dự phòng.
export const cartErrorMessage = (error, fallback) => error?.response?.data?.message || fallback;
