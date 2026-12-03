// Phí giao hàng: khớp be/src/modules/orders/pricing.js. Số tiền cuối cùng luôn do backend xác nhận.
export const SHIPPING_FEE = 30000;
export const FREE_SHIPPING_THRESHOLD = 500000;

export const shippingFeeFor = (subtotal) => (subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE);

// Chữ hiển thị (vd. "500.000đ") cho banner, chính sách, FAQ — đổi số ở trên là chữ đổi theo.
const vnd = (amount) => `${amount.toLocaleString('vi-VN')}đ`;
export const FREE_SHIPPING_MIN = vnd(FREE_SHIPPING_THRESHOLD);
export const SHIPPING_FEE_TEXT = vnd(SHIPPING_FEE);
export const FREE_SHIPPING_TEXT = `Miễn phí giao hàng cho đơn từ ${FREE_SHIPPING_MIN}`;
