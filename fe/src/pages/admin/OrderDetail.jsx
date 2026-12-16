import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { AdminPage, Badge, Panel } from '../../components/admin/AdminUI';
import { linkCls } from '../../components/admin/adminStyles';
import Loading from '../../components/common/Loading';
import ErrorMessage from '../../components/common/ErrorMessage';
import Button from '../../components/common/Button';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import OrderStatusBadge from '../../components/order/OrderStatusBadge';
import ProductImage from '../../components/common/ProductImage';
import { getAdmin, updateAdmin } from '../../services/adminService';
import { formatCurrency } from '../../utils/formatCurrency';
import { getErrorMessage } from '../../utils/errorMessage';
import { useToast } from '../../contexts/ToastContext';
import { useAdminCounters } from '../../hooks/useAdminCounters';
import { awaitingCustomer, nextOrderActions, PAYMENT_METHOD, PAYMENT_STATUS } from '../../constants/orderStatus';
import { formatAddress } from '../../utils/address';
import { awaitingPrepayment } from '../../constants/businessRules';
import { UNPAID_ORDER_TTL_MINUTES } from '../../constants/businessRules';
import { formatDateTime } from '../../utils/formatDate';


function PaymentStatusBadge({ status }) {
  const config = PAYMENT_STATUS[status];
  return (
    <Badge tone={config?.tone || 'neutral'} dot>
      {config?.label || status || '-'}
    </Badge>
  );
}

function BackLink() {
  return (
    <Link to="/admin/orders" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-muted hover:text-brand-700">
      <ArrowLeft size={16} aria-hidden="true" /> Quay lại danh sách đơn
    </Link>
  );
}

function InfoRow({ label, children }) {
  return (
    <div className="flex items-start justify-between gap-3 text-sm">
      <span className="shrink-0 text-ink-muted">{label}</span>
      <span className="min-w-0 break-words text-right text-ink">{children}</span>
    </div>
  );
}

// Các nút Admin chuyển trạng thái đơn; đơn Thanh toán mock chưa trả tiền chỉ còn nút Hủy đơn.
export function OrderActions({ order, busy, onPick }) {
  const actions = nextOrderActions(order);
  if (awaitingCustomer(order)) {
    return <p className="text-sm font-semibold text-indigo-700">Đang chờ khách xác nhận đã nhận hàng hoặc trả hàng</p>;
  }
  if (actions.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {actions.map(({ status, label, style }) => (
        <Button key={status} type="button" size="sm" variant={style} disabled={busy} onClick={() => onPick({ status, label })}>
          {label}
        </Button>
      ))}
    </div>
  );
}

export default function OrderDetail() {
  const { id } = useParams();
  const toast = useToast();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [pendingStatus, setPendingStatus] = useState(null);
  const { refreshCounters } = useAdminCounters();

  const load = useCallback(() =>
    getAdmin('orders', id)
      .then(setOrder)
      .catch((requestError) => setError(getErrorMessage(requestError, 'Không thể tải đơn hàng.'))),
    [id]
  );

  useEffect(() => {
    load();
  }, [load]);

  const changeStatus = async () => {
    if (!pendingStatus) return;
    setBusy(true);
    try {
      await updateAdmin('orders', id, { status: pendingStatus.status });
      toast.success('Đã cập nhật trạng thái đơn hàng.');
      await load();
    } catch (actionError) {
      toast.error(getErrorMessage(actionError, 'Không thể cập nhật trạng thái.'));
      // Lỗi 400/409 thường do đơn đã đổi ở nơi khác (vd. đơn mock tự hủy): tải lại để nút và trạng thái khớp thực tế.
      await load();
    } finally {
      refreshCounters();
      setBusy(false);
      setPendingStatus(null);
    }
  };

  if (error)
    return (
      <AdminPage>
        <BackLink />
        <ErrorMessage message={error} />
      </AdminPage>
    );
  if (!order)
    return (
      <AdminPage>
        <Loading />
      </AdminPage>
    );

  const address = order.shippingAddress || {};
  const addressLine = formatAddress(address);
  const userId = order.user?._id || (typeof order.user === 'string' ? order.user : null);

  // Mốc thời gian: chỉ dùng các trường thật có trong đơn.
  const timeline = [
    order.createdAt && { label: 'Đặt hàng', at: order.createdAt },
    order.deliveredAt && { label: 'Khách xác nhận đã nhận', at: order.deliveredAt },
    order.returnedAt && { label: 'Khách trả hàng', at: order.returnedAt, danger: true },
    order.cancelledAt && !order.returnedAt && { label: 'Đã hủy', at: order.cancelledAt, danger: true },
    order.refund && { label: `Hoàn ${formatCurrency(order.refund.amount)}`, at: order.refund.refundedAt },
    order.updatedAt && order.updatedAt !== order.createdAt && { label: 'Cập nhật gần nhất', at: order.updatedAt },
  ].filter(Boolean);

  return (
    <AdminPage>
      <BackLink />

      <Panel bodyClassName="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="break-all font-display text-xl font-bold text-ink">{order.orderCode}</h2>
          <p className="mt-1 text-sm text-ink-muted">Đặt ngày {formatDateTime(order.createdAt)}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <OrderStatusBadge order={order} />
            <PaymentStatusBadge status={order.paymentStatus} />
          </div>
          {awaitingPrepayment(order) && order.status === 'pending' && (
            <p className="mt-2 text-xs text-ink-muted">Đơn thanh toán online chưa được khách trả tiền: chỉ xác nhận được sau khi khách trả tiền; đơn tự hủy sau {UNPAID_ORDER_TTL_MINUTES} phút nếu chưa thanh toán.</p>
          )}
        </div>
        <OrderActions order={order} busy={busy} onPick={setPendingStatus} />
      </Panel>

      <ConfirmDialog
        open={Boolean(pendingStatus)}
        onClose={() => setPendingStatus(null)}
        onConfirm={changeStatus}
        title="Cập nhật trạng thái đơn hàng"
        message={pendingStatus ? `Chuyển đơn ${order?.orderCode} sang "${pendingStatus.label}"?` : ''}
        confirmLabel={pendingStatus?.label || 'Xác nhận'}
        danger={pendingStatus?.status === 'cancelled'}
      />

      <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
        <Panel title="Sản phẩm" subtitle={`${order.items.length} sản phẩm`} bodyClassName="" className="h-fit min-w-0">
          <ul className="divide-y divide-surface-border">
            {order.items.map((item) => (
              <li className="flex items-center gap-3 px-5 py-4 sm:gap-4" key={String(item.product)}>
                <ProductImage
                  className="h-14 w-14 shrink-0 rounded-md border border-surface-border bg-surface-subtle"
                  src={item.image}
                  alt={item.productName}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-ink">{item.productName}</p>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {formatCurrency(item.price)} / {item.unit} × {item.quantity}
                  </p>
                </div>
                <strong className="shrink-0 whitespace-nowrap text-sm text-ink">{formatCurrency(item.subtotal)}</strong>
              </li>
            ))}
          </ul>

          <div className="space-y-2.5 border-t border-surface-border bg-surface-subtle px-5 py-4 text-sm">
            <div className="flex justify-between gap-3">
              <span className="text-ink-muted">Tạm tính</span>
              <span className="text-ink">{formatCurrency(order.subtotal)}</span>
            </div>
            {order.discountAmount > 0 && (
              <div className="flex justify-between gap-3 text-brand-700">
                <span>Giảm giá voucher</span>
                <span>-{formatCurrency(order.discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between gap-3">
              <span className="text-ink-muted">Phí vận chuyển</span>
              <span className="text-ink">{formatCurrency(order.shippingFee)}</span>
            </div>
            <div className="flex justify-between gap-3 border-t border-surface-border pt-2.5 text-base font-bold text-ink">
              <span>Tổng cộng</span>
              <span>{formatCurrency(order.totalAmount)}</span>
            </div>
          </div>

          {order.note && (
            <div className="border-t border-surface-border px-5 py-4 text-sm">
              <p className="text-xs font-semibold text-ink-muted">Ghi chú của khách</p>
              <p className="mt-1 whitespace-pre-line break-words text-ink">{order.note}</p>
            </div>
          )}
        </Panel>

        <div className="min-w-0 space-y-5">
          <Panel title="Khách hàng" bodyClassName="space-y-2 p-5">
            <p className="break-words font-semibold text-ink">{order.user?.fullName || '-'}</p>
            {order.user?.email && <p className="break-all text-sm text-ink-muted">{order.user.email}</p>}
            {userId && (
              <Link to={`/admin/users/${userId}`} className={linkCls}>
                Xem hồ sơ khách hàng
              </Link>
            )}
          </Panel>

          <Panel title="Giao hàng" bodyClassName="space-y-1 p-5 text-sm">
            <p className="font-semibold text-ink">
              {address.recipientName || '-'}
              {address.phone && <span className="font-normal text-ink-muted"> · {address.phone}</span>}
            </p>
            {addressLine && <p className="break-words leading-6 text-ink-muted">{addressLine}</p>}
          </Panel>

          <Panel title="Thanh toán" bodyClassName="space-y-3 p-5">
            <InfoRow label="Phương thức">{PAYMENT_METHOD[order.paymentMethod]?.label || order.paymentMethod || '-'}</InfoRow>
            <InfoRow label="Trạng thái">
              <PaymentStatusBadge status={order.paymentStatus} />
            </InfoRow>
            {order.refund && (
              <InfoRow label="Đã hoàn">
                {formatCurrency(order.refund.amount)} · {formatDateTime(order.refund.refundedAt)}
              </InfoRow>
            )}
          </Panel>

          {timeline.length > 0 && (
            <Panel title="Mốc thời gian" bodyClassName="p-5">
              <ol className="space-y-4">
                {timeline.map((entry) => (
                  <li className="flex gap-3" key={entry.label}>
                    <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${entry.danger ? 'bg-sale' : 'bg-brand-500'}`} aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink">{entry.label}</p>
                      <p className="text-xs text-ink-muted">
                        {formatDateTime(entry.at)}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </Panel>
          )}
        </div>
      </div>
    </AdminPage>
  );
}
