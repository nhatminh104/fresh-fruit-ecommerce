import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { RefreshCw, Eye } from 'lucide-react';
import { AdminPage, Badge, EmptyRow, FilterTabs, ListPagination, PageIntro, Panel, SearchBox } from '../../components/admin/AdminUI';
import { useListQuery } from '../../hooks/useListQuery';
import { useAdminCounters } from '../../hooks/useAdminCounters';
import { table, selectCls } from '../../components/admin/adminStyles';
import Loading from '../../components/common/Loading';
import ErrorMessage from '../../components/common/ErrorMessage';
import Button from '../../components/common/Button';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import OrderStatusBadge from '../../components/order/OrderStatusBadge';
import { listAdmin, updateAdmin } from '../../services/adminService';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDate } from '../../utils/formatDate';
import { getErrorMessage } from '../../utils/errorMessage';
import { awaitingCustomer, nextOrderActions, ORDER_STATUS_OPTIONS, PAYMENT_METHOD, PAYMENT_STATUS, PAYMENT_STATUS_OPTIONS } from '../../constants/orderStatus';

const SEARCH_FIELDS = ['orderCode', 'user.fullName', 'user.email'];
const STATUS_VALUES = new Set(ORDER_STATUS_OPTIONS.map((option) => option.value));

function PaymentStatusBadge({ status }) {
  const config = PAYMENT_STATUS[status];
  return (
    <Badge tone={config?.tone || 'neutral'} dot>
      {config?.label || status || '-'}
    </Badge>
  );
}

export default function Orders() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [paymentFilter, setPaymentFilter] = useState('');
  const [pendingStatus, setPendingStatus] = useState(null);
  const { refreshCounters } = useAdminCounters();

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

  const { search, setSearch, filtered, pageItems, page, totalPages, from, to, setPage, hasQuery } = useListQuery(orders, {
    searchFields: SEARCH_FIELDS,
    filters: { status: statusFilter, paymentStatus: paymentFilter },
  });

  const statusTabs = useMemo(() => {
    const counts = orders.reduce((acc, order) => {
      acc[order.status] = (acc[order.status] || 0) + 1;
      return acc;
    }, {});
    return [
      { value: '', label: 'Tất cả', count: orders.length },
      ...ORDER_STATUS_OPTIONS.map((option) => ({ ...option, count: counts[option.value] || 0 })),
    ];
  }, [orders]);

  const requestStatusChange = (order, status) => {
    const label = nextOrderActions(order).find((action) => action.status === status)?.label || status;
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
      // Lỗi 400/409 thường do đơn đã đổi ở nơi khác (vd. đơn mock tự hủy): tải lại để nút và trạng thái khớp thực tế.
      // load() xóa lỗi cũ nên đặt thông báo lỗi sau khi tải xong.
      await load();
      setError(getErrorMessage(actionError, 'Không thể cập nhật trạng thái đơn hàng.'));
    } finally {
      refreshCounters();
      setBusyId(null);
      setPendingStatus(null);
    }
  };

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('');
    setPaymentFilter('');
  };

  const colSpan = 6;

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
          <SearchBox value={search} onChange={setSearch} label="Tìm đơn hàng" placeholder="Mã đơn, tên hoặc email khách..." className="min-w-[220px] flex-1 sm:max-w-xs" />
          <select
            value={paymentFilter}
            aria-label="Lọc theo thanh toán"
            onChange={(event) => setPaymentFilter(event.target.value)}
            className={selectCls}
          >
            <option value="">Tất cả thanh toán</option>
            {PAYMENT_STATUS_OPTIONS.map((option) => (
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
                          <span className="text-xs text-ink-muted">{PAYMENT_METHOD[order.paymentMethod]?.short || order.paymentMethod || '-'}</span>
                          <PaymentStatusBadge status={order.paymentStatus} />
                        </div>
                      </td>
                      <td className={`${table.td} whitespace-nowrap`}>
                        <OrderStatusBadge order={order} />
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
                          {awaitingCustomer(order) && (
                            <span className="self-center text-xs font-semibold text-indigo-700" title="Đơn đang giao: chờ khách bấm Đã nhận hàng hoặc Trả hàng">
                              Chờ khách xác nhận
                            </span>
                          )}
                          {nextOrderActions(order).map(({ status, label, style }) => (
                            <Button
                              key={status}
                              type="button"
                              variant={style}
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

        {!loading && <ListPagination page={page} totalPages={totalPages} from={from} to={to} total={filtered.length} noun="đơn hàng" onPage={setPage} />}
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
