// Bản sao luật nghiệp vụ của backend (be/src/config/businessRules.js).
// businessRules.test.js so sánh với file backend nên hai bên không thể lệch nhau.
export const MAX_QUANTITY_PER_ITEM = 50;

// Số lượng tối đa được chọn cho một sản phẩm: không quá tồn kho và không quá trần 50 mỗi sản phẩm.
export const maxQuantityFor = (stock) => (stock == null ? MAX_QUANTITY_PER_ITEM : Math.min(Number(stock), MAX_QUANTITY_PER_ITEM));

export const DEFAULT_LOW_STOCK_AT = 5;

export const ORDER_STATUS_TRANSITIONS = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipping', 'cancelled'],
  shipping: ['delivered'],
  delivered: [],
  cancelled: [],
};

export const CANCELLABLE_STATUSES = Object.keys(ORDER_STATUS_TRANSITIONS).filter((from) => ORDER_STATUS_TRANSITIONS[from].includes('cancelled'));

export const PREPAID_METHODS = ['mock'];

export const UNPAID_ORDER_TTL_MINUTES = 30;

export const SHIPPING_FEE = 30000;
export const FREE_SHIPPING_THRESHOLD = 500000;
export const shippingFeeFor = (subtotal) => (subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE);

// Đơn trả trước (Thanh toán mock) chưa trả tiền: cửa hàng chỉ được hủy, chưa xác nhận/giao (backend cũng chặn).
export const awaitingPrepayment = (order) => PREPAID_METHODS.includes(order?.paymentMethod) && order?.paymentStatus !== 'paid';

// Giới hạn số lượng đến từ Tồn kho (còn ít hơn trần 50) chứ không phải từ trần 50 mỗi sản phẩm.
export const limitedByStock = (stock) => stock != null && Number(stock) < MAX_QUANTITY_PER_ITEM;
