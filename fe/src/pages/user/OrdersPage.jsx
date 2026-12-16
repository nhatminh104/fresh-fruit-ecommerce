import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Package } from 'lucide-react';
import AccountLayout from '../../layouts/AccountLayout';
import Loading from '../../components/common/Loading';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import OrderStatusBadge from '../../components/order/OrderStatusBadge';
import { getOrders } from '../../services/orderService';
import { formatCurrency } from '../../utils/formatCurrency';
import { awaitingCustomer, ORDER_STATUS_OPTIONS } from '../../constants/orderStatus';
import { formatDate } from '../../utils/formatDate';

// Bộ lọc dùng đúng Trạng thái đơn của backend (GLOSSARY: Trạng thái đơn).
const STATUS_OPTIONS = [['all', 'Tất cả'], ...ORDER_STATUS_OPTIONS.map(({ value, label }) => [value, label])];

export default function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const filteredOrders = useMemo(
    () => orders.filter((order) => statusFilter === 'all' || order.status === statusFilter),
    [orders, statusFilter]
  );
  useEffect(() => {
    getOrders()
      .then(({ data }) => setOrders(data.data || []))
      .catch((err) => setError(err.response?.data?.message || 'Không thể tải đơn hàng.'))
      .finally(() => setLoading(false));
  }, []);
  return (
    <AccountLayout title="Đơn hàng của tôi">
      {!loading && !error && orders.length > 0 && (
        <div
          role="group"
          aria-label="Lọc theo trạng thái đơn"
          className="-mx-1 mb-5 flex gap-1 overflow-x-auto border-b border-surface-border px-1 [scrollbar-width:none]"
        >
          {STATUS_OPTIONS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setStatusFilter(value)}
              aria-pressed={statusFilter === value}
              className={`-mb-px shrink-0 border-b-2 px-3 py-2.5 text-sm transition-colors ${
                statusFilter === value
                  ? 'border-brand-500 font-bold text-brand-600'
                  : 'border-transparent text-ink-muted hover:text-brand-600'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorMessage message={error} />
      ) : !filteredOrders.length ? (
        <EmptyState
          icon={Package}
          title={orders.length ? 'Không có đơn hàng phù hợp' : 'Bạn chưa có đơn hàng'}
          description={orders.length ? 'Chọn trạng thái khác để xem các đơn còn lại.' : undefined}
        />
      ) : (
        <>
          {/* Desktop: bảng */}
          <div className="hidden overflow-hidden rounded-lg border border-surface-border md:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-subtle text-xs font-bold uppercase tracking-wide text-ink-muted">
                <tr>
                  <th scope="col" className="px-4 py-3">Mã đơn</th>
                  <th scope="col" className="px-4 py-3">Ngày đặt</th>
                  <th scope="col" className="px-4 py-3 text-center">Sản phẩm</th>
                  <th scope="col" className="px-4 py-3 text-right">Tổng tiền</th>
                  <th scope="col" className="px-4 py-3">Trạng thái</th>
                  <th scope="col" className="px-4 py-3 text-right">
                    <span className="sr-only">Thao tác</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {filteredOrders.map((order) => (
                  <tr key={order._id} className="transition-colors hover:bg-brand-50/40">
                    <td className="px-4 py-3 font-bold text-ink">{order.orderCode}</td>
                    <td className="px-4 py-3 text-ink-muted">{formatDate(order.createdAt)}</td>
                    <td className="px-4 py-3 text-center text-ink-muted">{order.items.length}</td>
                    <td className="px-4 py-3 text-right font-bold text-brand-600">{formatCurrency(order.totalAmount)}</td>
                    <td className="px-4 py-3">
                      <OrderStatusBadge order={order} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        to={`/orders/${order._id}`}
                        className="text-sm font-bold text-brand-600 hover:text-brand-700"
                        aria-label={`Xem đơn hàng ${order.orderCode}`}
                      >
                        {awaitingCustomer(order) ? 'Xác nhận nhận hàng' : 'Xem'}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile: thẻ xếp chồng */}
          <ul className="space-y-3 md:hidden">
            {filteredOrders.map((order) => (
              <li key={order._id}>
                <Link
                  to={`/orders/${order._id}`}
                  className="block rounded-lg border border-surface-border p-4 transition-colors hover:border-brand-300"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-bold text-ink">{order.orderCode}</p>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {formatDate(order.createdAt)} · {order.items.length} sản phẩm
                      </p>
                    </div>
                    <OrderStatusBadge order={order} className="shrink-0" />
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-surface-border pt-3">
                    <span className="font-bold text-brand-600">{formatCurrency(order.totalAmount)}</span>
                    <span className="inline-flex items-center gap-0.5 text-sm font-bold text-brand-600">
                      {awaitingCustomer(order) ? 'Xác nhận nhận hàng' : 'Xem'} <ChevronRight size={15} aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </AccountLayout>
  );
}
