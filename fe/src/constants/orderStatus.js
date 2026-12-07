// Nhãn và quy tắc của Đơn hàng / Thanh toán: nguồn duy nhất cho trang khách, trang admin và biểu đồ.
// Chữ theo GLOSSARY.md.
import { ORDER_STATUS_TRANSITIONS, PREPAID_METHODS } from './businessRules';

export const ORDER_STATUS_OPTIONS = [
  { value: 'pending', label: 'Chờ xác nhận' },
  { value: 'confirmed', label: 'Đã xác nhận' },
  { value: 'shipping', label: 'Đang giao' },
  { value: 'delivered', label: 'Đã giao' },
  { value: 'cancelled', label: 'Đã hủy' },
];
export const ORDER_STATUS_LABEL = Object.fromEntries(ORDER_STATUS_OPTIONS.map(({ value, label }) => [value, label]));

// Nút admin chuyển đơn sang trạng thái đích.
const ORDER_ACTIONS = {
  confirmed: { label: 'Xác nhận', style: 'primary' },
  shipping: { label: 'Giao hàng', style: 'primary' },
  delivered: { label: 'Đã giao', style: 'secondary' },
  cancelled: { label: 'Hủy đơn', style: 'danger' },
};
// Đơn trả trước (Thanh toán mock) chưa trả tiền: cửa hàng chỉ được hủy, chưa xác nhận/giao (backend cũng chặn).
export const awaitingPrepayment = (order) => PREPAID_METHODS.includes(order?.paymentMethod) && order?.paymentStatus !== 'paid';
export const nextOrderActions = (order) =>
  (ORDER_STATUS_TRANSITIONS[order?.status] || [])
    .filter((to) => to === 'cancelled' || !awaitingPrepayment(order))
    .map((to) => ({ status: to, ...ORDER_ACTIONS[to] }));

export const PAYMENT_STATUS_OPTIONS = [
  { value: 'pending', label: 'Chưa thanh toán', tone: 'warning' },
  { value: 'paid', label: 'Đã thanh toán', tone: 'brand' },
  { value: 'failed', label: 'Thất bại', tone: 'danger' },
  { value: 'refunded', label: 'Đã hoàn tiền', tone: 'violet' },
];
export const PAYMENT_STATUS = Object.fromEntries(PAYMENT_STATUS_OPTIONS.map((option) => [option.value, option]));

// Đơn đã hủy khi chưa trả tiền vẫn "chưa thanh toán" (không phải thất bại): nói rõ là đã hủy.
export function paymentStatusLabel(order) {
  if (order.status === 'cancelled' && order.paymentStatus === 'pending') return 'Đã hủy – chưa thanh toán';
  return PAYMENT_STATUS[order.paymentStatus]?.label || order.paymentStatus || '-';
}

export const PAYMENT_METHODS = [
  { value: 'cod', label: 'Thanh toán khi nhận hàng', short: 'COD' },
  { value: 'mock', label: 'Thanh toán online (demo)', short: 'Online (demo)' },
];
export const PAYMENT_METHOD = Object.fromEntries(PAYMENT_METHODS.map((method) => [method.value, method]));
