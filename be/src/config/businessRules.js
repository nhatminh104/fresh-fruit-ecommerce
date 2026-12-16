// Luật nghiệp vụ dùng chung. File thuần (không import gì) để frontend import lại trong test
// và kiểm tra bản sao ở fe/src/constants/businessRules.js khớp với backend (fe/src/constants/businessRules.test.js).

// Trần số lượng một sản phẩm trong một giỏ/đơn: một khách không giữ được cả kho bằng một đơn chưa thanh toán.
export const MAX_QUANTITY_PER_ITEM = 50;

// Số lượng tối đa của một sản phẩm trong giỏ/đơn: không quá Tồn kho và không quá trần 50 mỗi sản phẩm.
export const maxQuantityFor = (stock) => (stock == null ? MAX_QUANTITY_PER_ITEM : Math.min(Number(stock), MAX_QUANTITY_PER_ITEM));

// Ngưỡng sắp hết hàng mặc định khi sản phẩm chưa đặt ngưỡng riêng.
export const DEFAULT_LOW_STOCK_AT = 5;

// Bước chuyển Trạng thái đơn do Admin thực hiện (GLOSSARY: Trạng thái đơn, Hủy đơn).
// Đơn đang giao chỉ Khách hàng chuyển tiếp (CUSTOMER_RESPONSE_STATUS) nên Admin không còn bước nào.
export const ORDER_STATUS_TRANSITIONS = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipping', 'cancelled'],
  shipping: [],
  delivered: [],
  cancelled: [],
};

// Đơn ở trạng thái này chờ Khách hàng phản hồi: Đã nhận hàng (-> delivered) hoặc Trả hàng (-> cancelled).
export const CUSTOMER_RESPONSE_STATUS = 'shipping';

// Trạng thái còn hủy được = trạng thái có bước chuyển sang cancelled.
export const CANCELLABLE_STATUSES = Object.keys(ORDER_STATUS_TRANSITIONS).filter((from) => ORDER_STATUS_TRANSITIONS[from].includes('cancelled'));

// Trạng thái cho phép Khách hàng chỉnh sửa địa chỉ giao hàng (trước khi đơn chuyển sang đang giao).
export const EDITABLE_SHIPPING_ADDRESS_STATUSES = ['pending', 'confirmed'];

// Trạng thái đích Admin được đặt (mọi bước trong ORDER_STATUS_TRANSITIONS).
export const ADMIN_ORDER_TARGETS = [...new Set(Object.values(ORDER_STATUS_TRANSITIONS).flat())];

// Phương thức phải trả tiền trước khi cửa hàng xác nhận/giao (Thanh toán mock); COD trả khi nhận hàng.
export const PREPAID_METHODS = ['mock'];

// Đơn Thanh toán mock chưa trả tiền quá thời gian này thì tự hủy (hoàn Tồn kho, trả lượt Voucher).
export const UNPAID_ORDER_TTL_MINUTES = 30;

// Phí giao hàng: đơn có tạm tính từ ngưỡng này trở lên được miễn phí giao hàng.
export const SHIPPING_FEE = 30000;
export const FREE_SHIPPING_THRESHOLD = 500000;
export const shippingFeeFor = (subtotal) => (subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE);

// Đơn trả trước (Thanh toán mock) chưa trả tiền: cửa hàng chỉ được hủy, chưa xác nhận/giao.
export const awaitingPrepayment = (order) => PREPAID_METHODS.includes(order?.paymentMethod) && order?.paymentStatus !== 'paid';

// Giới hạn số lượng đến từ Tồn kho (còn ít hơn trần 50) chứ không phải từ trần 50 mỗi sản phẩm.
export const limitedByStock = (stock) => stock != null && Number(stock) < MAX_QUANTITY_PER_ITEM;

// Đơn cho phép Đánh giá: đã giao, hoặc Khách hàng đã Trả hàng lúc đang giao (đã thấy hàng). Đơn hủy trước khi giao thì không.
export const isReviewableOrder = (order) => order?.status === 'delivered' || (order?.status === 'cancelled' && Boolean(order?.returnedAt));
