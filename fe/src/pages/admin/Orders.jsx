import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, RefreshCw, Search, X, Eye } from 'lucide-react';
import { AdminPage, Badge, EmptyRow, FilterTabs, PageIntro, Panel } from '../../components/admin/AdminUI';
import { inputCls, table, selectCls } from '../../components/admin/adminStyles';
import Loading from '../../components/common/Loading';
import ErrorMessage from '../../components/common/ErrorMessage';
import Button from '../../components/common/Button';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import OrderStatusBadge from '../../components/order/OrderStatusBadge';
import { listAdmin, updateAdmin } from '../../services/adminService';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDate } from '../../utils/formatDate';
import { getErrorMessage } from '../../utils/errorMessage';
import { ORDER_STATUS_TRANSITIONS, ORDER_STATUS_OPTIONS, ORDER_ACTION_STYLE } from '../../constants/orderStatus';

const PAGE_SIZE = 10;
const ACTION_LABELS = { confirmed: 'Xác nhận', cancelled: 'Hủy đơn', shipping: 'Đang giao', delivered: 'Đã giao' };
const NEXT_ACTIONS = Object.fromEntries(
  Object.entries(ORDER_STATUS_TRANSITIONS).map(([from, targets]) => [
    from,
    targets.map((to) => [to, ACTION_LABELS[to] || to]),
  ])
);
const ACTION_STYLE = ORDER_ACTION_STYLE;
const STATUS_OPTIONS = ORDER_STATUS_OPTIONS;
const STATUS_VALUES = new Set(STATUS_OPTIONS.map((option) => option.value));
const PAYMENT_OPTIONS = [
  { value: 'pending', label: 'Chờ thanh toán' },
  { value: 'paid', label: 'Đã thanh toán' },
  { value: 'failed', label: 'Thất bại' },
  { value: 'refunded', label: 'Đã hoàn' },
];
const PAYMENT_TONE = { pending: 'warning', paid: 'brand', failed: 'danger', refunded: 'violet' };
const PAYMENT_METHOD_LABEL = { cod: 'COD', mock: 'Online (demo)' };

function PaymentStatusBadge({ status }) {
  const label = PAYMENT_OPTIONS.find((option) => option.value === status)?.label || status || '-';
  return (
    <Badge tone={PAYMENT_TONE[status] || 'neutral'} dot>
      {label}
    </Badge>
  );
}

export default function Orders() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pendingStatus, setPendingStatus] = useState(null);

  // Trạng thái lọc đồng bộ với URL (?status=pending) để link từ topbar mở sẵn bộ lọc.
  const statusParam = searchParams.get('status') || '';
  const statusFilter = STATUS_VALUES.has(statusParam) ? statusParam : '';

  const setStatusFilter = (value) => {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set('status', value);
        else next.delete('status');
        return next;
      },
      { replace: true }
    );
  };

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await listAdmin('orders');
      setOrders(Array.isArray(data) ? data : []);
    } catch (loadError) {
      setError(getErrorMessage(loadError, 'Không thể tải đơn hàng.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim().toLowerCase()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, statusFilter, paymentFilter]);

  const filtered = useMemo(() => {
    let result = orders;
    if (debouncedSearch) {
      result = result.filter((order) =>
        [order.orderCode, order.user?.fullName, order.user?.email]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(debouncedSearch))
      );
    }
    if (statusFilter) result = result.filter((order) => order.status === statusFilter);
    if (paymentFilter) result = result.filter((order) => order.paymentStatus === paymentFilter);
    return result;
  }, [orders, debouncedSearch, statusFilter, paymentFilter]);

  const statusTabs = useMemo(() => {
    const counts = orders.reduce((acc, order) => {
      acc[order.status] = (acc[order.status] || 0) + 1;
      return acc;
    }, {});
    return [
      { value: '', label: 'Tất cả', count: orders.length },
      ...STATUS_OPTIONS.map((option) => ({ ...option, count: counts[option.value] || 0 })),
    ];
  }, [orders]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const hasQuery = Boolean(debouncedSearch) || Boolean(statusFilter) || Boolean(paymentFilter);

  const requestStatusChange = (order, status) => {
    const label = NEXT_ACTIONS[order.status]?.find(([value]) => value === status)?.[1] || status;
    setPendingStatus({ order, status, label });
  };

  const changeStatus = async () => {
    if (!pendingStatus) return;
    const { order, status } = pendingStatus;
    setBusyId(order._id);
    try {
      await updateAdmin('orders', order._id, { status });
      await load();
    } catch (actionError) {
      setError(getErrorMessage(actionError, 'Không thể cập nhật trạng thái đơn hàng.'));
    } finally {
      setBusyId(null);
      setPendingStatus(null);
    }
  };

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('');
    setPaymentFilter('');
  };

  const colSpan = 7;

  return (
    <AdminPage>
      <PageIntro
        actions={
          <Button type="button" variant="secondary" size="sm" icon={RefreshCw} onClick={load} disabled={loading}>
            {loading ? 'Đang tải...' : 'Làm mới'}
          </Button>
        }
      >
        Theo dõi và xử lý đơn hàng
        {!loading && (
          <span className="ml-1 text-ink-light">
            · {hasQuery ? `${filtered.length}/${orders.length}` : orders.length} đơn
          </span>
        )}
      </PageIntro>

      <FilterTabs label="Lọc theo trạng thái đơn" tabs={statusTabs} value={statusFilter} onChange={setStatusFilter} />

      {error && (
        <div className="flex flex-wrap items-center gap-3">
          <ErrorMessage message={error} />
          <Button type="button" variant="secondary" size="sm" onClick={load}>
            Thử lại
          </Button>
        </div>
      )}

      <Panel bodyClassName="">
        <div className="flex flex-wrap items-center gap-3 border-b border-surface-border p-4">
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-light" aria-hidden="true" />
            <input
              type="text"
              value={search}
              aria-label="Tìm đơn hàng"
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Mã đơn, tên hoặc email khách..."
              className={`${inputCls} py-2 pl-9 pr-9`}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink-muted hover:bg-surface-muted hover:text-ink"
                aria-label="Xóa tìm kiếm"
              >
                <X size={14} />
              </button>
            )}
          </div>
          <select
            value={paymentFilter}
            aria-label="Lọc theo thanh toán"
            onChange={(event) => setPaymentFilter(event.target.value)}
            className={selectCls}
          >
            <option value="">Tất cả thanh toán</option>
            {PAYMENT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {hasQuery && (
            <button type="button" onClick={clearFilters} className="text-xs font-bold text-brand-600 hover:underline">
              Xóa bộ lọc
            </button>
          )}
        </div>

        {loading ? (
          <Loading />
        ) : (
          <div className={table.wrap}>
            <table className={`${table.table} min-w-[860px]`}>
              <thead>
                <tr className={table.headRow}>
                  <th className={table.th}>Mã đơn / Ngày</th>
                  <th className={table.th}>Khách hàng</th>
                  <th className={`${table.th} text-right`}>Tổng tiền</th>
                  <th className={table.th}>Thanh toán</th>
                  <th className={table.th}>Trạng thái</th>
                  <th className={`${table.th} text-right`}>Thao tác</th>
                </tr>
              </thead>
              <tbody className={table.body}>
                {orders.length === 0 ? (
                  <EmptyRow colSpan={colSpan}>Chưa có đơn hàng nào.</EmptyRow>
                ) : filtered.length === 0 ? (
                  <EmptyRow colSpan={colSpan}>Không tìm thấy đơn hàng phù hợp.</EmptyRow>
                ) : (
                  pageItems.map((order) => (
                    <tr className={table.row} key={order._id}>
                      <td className={`${table.td} whitespace-nowrap`}>
                        <Link className="font-semibold text-brand-600 hover:text-brand-700 hover:underline" to={`/admin/orders/${order._id}`}>
                          {order.orderCode}
                        </Link>
                        <p className="text-xs text-ink-muted">{formatDate(order.createdAt)}</p>
                      </td>
                      <td className={`${table.td} max-w-[240px]`}>
                        <p className="truncate font-semibold">{order.user?.fullName || order.user?.email || '-'}</p>
                        {order.user?.fullName && order.user?.email && (
                          <p className="truncate text-xs text-ink-muted">{order.user.email}</p>
                        )}
                      </td>
                      <td className={`${table.td} whitespace-nowrap text-right`}>
                        <p className="font-bold">{formatCurrency(order.totalAmount)}</p>
                        {Array.isArray(order.items) && <p className="text-xs text-ink-muted">{order.items.length} sản phẩm</p>}
                      </td>
                      <td className={`${table.td} whitespace-nowrap`}>
                        <div className="flex flex-col items-start gap-1">
                          <span className="text-xs text-ink-muted">{PAYMENT_METHOD_LABEL[order.paymentMethod] || order.paymentMethod || '-'}</span>
                          <PaymentStatusBadge status={order.paymentStatus} />
                        </div>
                      </td>
                      <td className={`${table.td} whitespace-nowrap`}>
                        <OrderStatusBadge status={order.status} />
                      </td>
                      <td className={table.td}>
                        <div className="flex justify-end gap-2 whitespace-nowrap">
                          <Link
                            className="grid h-8 w-8 place-items-center rounded-md border border-surface-border text-ink transition-colors hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700"
                            to={`/admin/orders/${order._id}`}
                            aria-label={`Xem chi tiết đơn ${order.orderCode}`}
                            title="Xem chi tiết"
                          >
                            <Eye size={15} aria-hidden="true" />
                          </Link>
                          {(NEXT_ACTIONS[order.status] || []).map(([status, label]) => (
                            <Button
                              key={status}
                              type="button"
                              variant={ACTION_STYLE[status] || 'secondary'}
                              size="sm"
                              className="px-2.5"
                              disabled={busyId === order._id}
                              onClick={() => requestStatusChange(order, status)}
                            >
                              {busyId === order._id ? '...' : label}
                            </Button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {!loading && filtered.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-surface-border px-5 py-3 text-xs text-ink-muted">
            <p>
              Hiển thị {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} / {filtered.length} đơn hàng
            </p>
            {totalPages > 1 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage(safePage - 1)}
                  className="grid h-8 w-8 place-items-center rounded-md border border-surface-border bg-white text-ink hover:border-brand-400 disabled:opacity-40"
                  aria-label="Trang trước"
                >
                  <ChevronLeft size={14} />
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setPage(n)}
                    aria-current={n === safePage ? 'page' : undefined}
                    className={`h-8 min-w-8 rounded-md px-2 font-bold ${n === safePage ? 'bg-brand-500 text-white' : 'border border-surface-border bg-white text-ink hover:border-brand-400'}`}
                  >
                    {n}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage(safePage + 1)}
                  className="grid h-8 w-8 place-items-center rounded-md border border-surface-border bg-white text-ink hover:border-brand-400 disabled:opacity-40"
                  aria-label="Trang sau"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            )}
          </div>
        )}
      </Panel>

      <ConfirmDialog
        open={Boolean(pendingStatus)}
        onClose={() => setPendingStatus(null)}
        onConfirm={changeStatus}
        title="Cập nhật trạng thái đơn hàng"
        message={
          pendingStatus
            ? `Chuyển đơn ${pendingStatus.order.orderCode} sang "${pendingStatus.label}"?`
            : ''
        }
        confirmLabel={pendingStatus?.label || 'Xác nhận'}
        danger={pendingStatus?.status === 'cancelled'}
      />
    </AdminPage>
  );
}
