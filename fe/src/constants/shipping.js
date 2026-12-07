// Chữ về phí giao hàng. Số tiền nằm ở businessRules.js (khớp backend); số cuối cùng luôn do backend xác nhận.
import { FREE_SHIPPING_THRESHOLD, SHIPPING_FEE } from './businessRules';

// Chữ hiển thị (vd. "500.000đ") cho banner, chính sách, FAQ — đổi số ở trên là chữ đổi theo.
const vnd = (amount) => `${amount.toLocaleString('vi-VN')}đ`;
export const FREE_SHIPPING_MIN = vnd(FREE_SHIPPING_THRESHOLD);
export const SHIPPING_FEE_TEXT = vnd(SHIPPING_FEE);
export const FREE_SHIPPING_TEXT = `Miễn phí giao hàng cho đơn từ ${FREE_SHIPPING_MIN}`;
