// Phí giao hàng: khớp be/src/modules/orders/pricing.js. Số tiền cuối cùng luôn do backend xác nhận.
export const SHIPPING_FEE = 30000;
export const FREE_SHIPPING_THRESHOLD = 500000;

export const shippingFeeFor = (subtotal) => (subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE);
