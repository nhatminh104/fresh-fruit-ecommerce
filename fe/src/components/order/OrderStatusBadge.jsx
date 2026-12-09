
import { ORDER_STATUS_LABEL } from '../../constants/orderStatus';

// Màu của từng Trạng thái đơn (nhãn lấy từ constants/orderStatus).
const statusStyle = {
  pending: {
    className: 'bg-amber-50 text-amber-700 border-amber-200',
    dot: 'bg-amber-500',
  },
  confirmed: {
    className: 'bg-sky-50 text-sky-700 border-sky-200',
    dot: 'bg-sky-500',
  },
  shipping: {
    className: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    dot: 'bg-indigo-500',
  },
  delivered: {
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dot: 'bg-emerald-500',
  },
  cancelled: {
    className: 'bg-rose-50 text-rose-700 border-rose-200',
    dot: 'bg-rose-500',
  },
};

// Truyền cả order (để biết đơn đã hủy do Khách hàng trả hàng) hoặc chỉ status.
export default function OrderStatusBadge({ order, status: statusProp = 'pending', className = '' }) {
  const status = order?.status ?? statusProp;
  const returned = Boolean(order?.returnedAt);
  const config = statusStyle[status] || {
    className: 'bg-surface-subtle text-ink-muted border-surface-border',
    dot: 'bg-ink-light',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold tracking-wide ${config.className} ${className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${config.dot}`} aria-hidden="true" />
      {ORDER_STATUS_LABEL[status] || status}
      {returned && status === 'cancelled' && ' · Trả hàng'}
    </span>
  );
}
