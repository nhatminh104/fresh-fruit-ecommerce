import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Ban, Check, CreditCard, MapPin, PackageCheck, Pencil, Star, Undo2, Wallet } from 'lucide-react';
import AccountLayout from '../../layouts/AccountLayout';
import Loading from '../../components/common/Loading';
import ErrorMessage from '../../components/common/ErrorMessage';
import OrderStatusBadge from '../../components/order/OrderStatusBadge';
import ProductImage from '../../components/common/ProductImage';
import Button from '../../components/common/Button';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import Modal from '../../components/common/Modal';
import ReviewForm from '../../components/product/ReviewForm';
import AddressFormFields from '../../components/address/AddressFormFields';
import { cancelOrder, getOrder, receiveOrder, returnOrder, updateOrderShippingAddress } from '../../services/orderService';
import { getAddresses } from '../../services/addressService';
import { createPayment } from '../../services/paymentService';
import { createReview, getMyReviews } from '../../services/reviewService';
import { formatCurrency } from '../../utils/formatCurrency';
import { getErrorMessage } from '../../utils/errorMessage';
import { useToast } from '../../contexts/ToastContext';
import { awaitingCustomer, ORDER_STATUS_OPTIONS, PAYMENT_METHOD, paymentStatusLabel } from '../../constants/orderStatus';
import { awaitingPrepayment, CANCELLABLE_STATUSES, EDITABLE_SHIPPING_ADDRESS_STATUSES, isReviewableOrder, UNPAID_ORDER_TTL_MINUTES } from '../../constants/businessRules';
import { formatDateTime } from '../../utils/formatDate';
import { formatAddress } from '../../utils/address';

// Các bước của luồng đơn bình thường (không gồm "Đã hủy"), theo thứ tự ORDER_STATUS_TRANSITIONS.
const STEPS = ORDER_STATUS_OPTIONS.filter(({ value }) => value !== 'cancelled');

function StatusProgress({ status }) {
  const current = STEPS.findIndex((step) => step.value === status);
  return (
    <ol className="grid grid-cols-4 gap-1" aria-label="Tiến trình đơn hàng">
      {STEPS.map((step, index) => {
        const done = index <= current;
        return (
          <li key={step.value} className="relative flex flex-col items-center text-center" aria-current={index === current ? 'step' : undefined}>
            {index > 0 && (
              <span
                className={`absolute right-1/2 top-3.5 h-0.5 w-full -translate-y-1/2 ${done ? 'bg-brand-500' : 'bg-surface-border'}`}
                aria-hidden="true"
              />
            )}
            <span
              className={`relative z-10 grid h-7 w-7 place-items-center rounded-full border-2 text-xs font-bold ${
                done ? 'border-brand-500 bg-brand-500 text-white' : 'border-surface-border bg-white text-ink-light'
              }`}
            >
              {done ? <Check size={14} aria-hidden="true" /> : index + 1}
            </span>
            <span className={`mt-2 text-[11px] leading-tight sm:text-xs ${done ? 'font-bold text-ink' : 'text-ink-muted'}`}>
              {step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Row({ label, children, className = '' }) {
  return (
    <div className={`flex justify-between gap-4 ${className}`}>
      <dt className="text-ink-muted">{label}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  );
}

export default function OrderDetailPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const toast = useToast();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [paying, setPaying] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  // Phản hồi của khách cho đơn đang giao: 'receive' (Đã nhận hàng) hoặc 'return' (Trả hàng).
  const [pendingResponse, setPendingResponse] = useState(null);
  const [responding, setResponding] = useState(false);
  const [error, setError] = useState('');
  // Sản phẩm khách đã đánh giá (mỗi sản phẩm chỉ đánh giá một lần) và sản phẩm đang mở form đánh giá.
  const [reviewedIds, setReviewedIds] = useState(() => new Set());
  const [reviewing, setReviewing] = useState(null);
  // Chỉnh sửa địa chỉ giao hàng khi đơn chưa bắt đầu giao.
  const [editingAddress, setEditingAddress] = useState(false);
  const [addressForm, setAddressForm] = useState({
    recipientName: '',
    phone: '',
    province: '',
    ward: '',
    streetAddress: '',
  });
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [addressError, setAddressError] = useState('');
  const [savingAddress, setSavingAddress] = useState(false);

  useEffect(() => {
    if (searchParams.get('payment') === 'failed') {
      toast.error('Thanh toán chưa hoàn tất. Bạn có thể thử thanh toán lại.');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    getOrder(id)
      .then(({ data }) => setOrder(data.data))
      .catch((err) => setError(err.response?.data?.message || 'Không thể tải đơn hàng.'))
      .finally(() => setLoading(false));
  }, [id]);

  const reviewable = isReviewableOrder(order);
  useEffect(() => {
    if (!reviewable) return;
    getMyReviews()
      .then(({ data }) => setReviewedIds(new Set(data.data.map((r) => String(r.product?._id || r.product)))))
      .catch(() => {});
  }, [reviewable]);

  const submitReview = async ({ rating, comment }) => {
    await createReview({ product: reviewing.productId, order: order._id, rating, comment });
    setReviewedIds((ids) => new Set(ids).add(reviewing.productId));
    setReviewing(null);
    toast.success('Đã gửi đánh giá. Cảm ơn bạn!');
  };

  const handleCancel = async () => {
    setCancelling(true);
    try {
      const { data } = await cancelOrder(id);
      setOrder(data.data);
      toast.success('Đã hủy đơn hàng.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể hủy đơn hàng.'));
    } finally {
      setCancelling(false);
      setConfirmCancel(false);
    }
  };

  const handleResponse = async () => {
    const receiving = pendingResponse === 'receive';
    setResponding(true);
    try {
      const { data } = await (receiving ? receiveOrder(id) : returnOrder(id));
      setOrder(data.data);
      toast.success(receiving ? 'Cảm ơn bạn đã xác nhận nhận hàng!' : 'Đã ghi nhận trả hàng, đơn hàng đã được hủy.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể cập nhật đơn hàng.'));
    } finally {
      setResponding(false);
      setPendingResponse(null);
    }
  };

  const handlePay = async () => {
    setPaying(true);
    try {
      await createPayment({ orderId: order._id, method: order.paymentMethod });
      const { data } = await getOrder(id);
      setOrder(data.data);
      toast.success('Thanh toán thành công.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể thanh toán. Vui lòng thử lại.'));
    } finally {
      setPaying(false);
    }
  };

  const openEditAddress = () => {
    const current = order.shippingAddress || {};
    setAddressForm({
      recipientName: current.recipientName || '',
      phone: current.phone || '',
      province: current.province || '',
      ward: current.ward || '',
      streetAddress: current.streetAddress || '',
    });
    setAddressError('');
    setEditingAddress(true);
    getAddresses()
      .then(({ data }) => setSavedAddresses(data.data || []))
      .catch(() => {});
  };

  const applySavedAddress = (saved) => {
    setAddressForm({
      recipientName: saved.recipientName || '',
      phone: saved.phone || '',
      province: saved.province || '',
      ward: saved.ward || '',
      streetAddress: saved.streetAddress || '',
    });
    setAddressError('');
  };

  const handleSaveAddress = async (event) => {
    event.preventDefault();
    setSavingAddress(true);
    setAddressError('');
    try {
      const { data } = await updateOrderShippingAddress(id, addressForm);
      setOrder((prev) => ({ ...data.data, refund: prev?.refund }));
      setEditingAddress(false);
      toast.success('Đã cập nhật địa chỉ giao hàng.');
    } catch (err) {
      setAddressError(getErrorMessage(err, 'Không thể cập nhật địa chỉ giao hàng.'));
    } finally {
      setSavingAddress(false);
    }
  };

  const baseCrumbs = [
    { label: 'Tài khoản', to: '/profile' },
    { label: 'Đơn hàng', to: '/orders' },
  ];

  if (loading || error || !order)
    return (
      <AccountLayout title="Chi tiết đơn hàng" crumbs={[...baseCrumbs, { label: 'Chi tiết' }]}>
        {loading ? <Loading /> : <ErrorMessage message={error || 'Không tìm thấy đơn hàng.'} />}
      </AccountLayout>
    );

  const address = order.shippingAddress || {};
  const previousLocation = address.district ? [address.ward, address.district, address.province].filter(Boolean).join(', ') : '';
  const canEditAddress = EDITABLE_SHIPPING_ADDRESS_STATUSES.includes(order.status);
  const canCancel = CANCELLABLE_STATUSES.includes(order.status) && order.paymentStatus !== 'paid';
  // Thanh toán online (demo) chỉ khi đơn còn chờ xác nhận (backend chặn các trạng thái khác).
  const canPay = awaitingPrepayment(order) && order.status === 'pending';
  const waitingForMe = awaitingCustomer(order);

  const actions = (canPay || canCancel || waitingForMe) && (
    <div className="flex flex-wrap items-center gap-2">
      {waitingForMe && (
        <>
          <Button size="sm" onClick={() => setPendingResponse('receive')} loading={responding && pendingResponse === 'receive'}>
            <PackageCheck size={14} aria-hidden="true" /> Đã nhận hàng
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setPendingResponse('return')} loading={responding && pendingResponse === 'return'}>
            <Undo2 size={14} aria-hidden="true" /> Trả hàng
          </Button>
        </>
      )}
      {canPay && (
        <Button size="sm" onClick={handlePay} loading={paying}>
          <CreditCard size={14} aria-hidden="true" />{' '}
          {order.paymentStatus === 'failed' || searchParams.get('payment') === 'failed' ? 'Thanh toán lại' : 'Thanh toán ngay'}
        </Button>
      )}
      {canPay && <span className="text-xs text-ink-muted">Đơn tự hủy sau {UNPAID_ORDER_TTL_MINUTES} phút nếu chưa thanh toán.</span>}
      {canCancel && (
        <Button variant="danger" size="sm" onClick={() => setConfirmCancel(true)} loading={cancelling}>
          <Ban size={14} aria-hidden="true" /> Hủy đơn
        </Button>
      )}
    </div>
  );

  return (
    <AccountLayout
      title={`Đơn hàng #${order.orderCode}`}
      crumbs={[...baseCrumbs, { label: `#${order.orderCode}` }]}
      actions={actions}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-ink-muted">
          <OrderStatusBadge order={order} />
          <span>Đặt lúc {formatDateTime(order.createdAt)}</span>
        </div>

        {order.status === 'cancelled' ? (
          <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
            {order.returnedAt ? 'Bạn đã trả hàng, đơn hàng đã được hủy' : 'Đơn hàng đã bị hủy'}
            {order.cancelledAt ? ` lúc ${formatDateTime(order.cancelledAt)}` : ''}.
          </p>
        ) : (
          <section className="rounded-lg border border-surface-border p-4">
            <StatusProgress status={order.status} />
            {waitingForMe && (
              <p className="mt-4 rounded-md bg-indigo-50 px-3 py-2 text-sm text-indigo-800">
                Đơn hàng đang được giao. Khi nhận được hàng, hãy bấm <b>Đã nhận hàng</b>; nếu không muốn nhận, bấm <b>Trả hàng</b>.
              </p>
            )}
          </section>
        )}

        <section className="rounded-lg border border-surface-border">
          <h3 className="border-b border-surface-border px-4 py-3 font-display text-base font-bold text-ink">
            Sản phẩm ({order.items.length})
          </h3>
          <table className="w-full text-left text-sm">
            <thead className="hidden bg-surface-subtle text-xs font-bold uppercase tracking-wide text-ink-muted sm:table-header-group">
              <tr>
                <th scope="col" className="px-4 py-2.5">Sản phẩm</th>
                <th scope="col" className="px-4 py-2.5 text-right">Đơn giá</th>
                <th scope="col" className="px-4 py-2.5 text-center">Số lượng</th>
                <th scope="col" className="px-4 py-2.5 text-right">Thành tiền</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {order.items.map((item) => (
                <tr key={String(item.product)} className="flex flex-wrap items-center gap-x-3 px-4 py-3 sm:table-row sm:p-0">
                  <td className="flex min-w-0 flex-1 items-center gap-3 sm:px-4 sm:py-3">
                    <ProductImage
                      className="h-14 w-14 shrink-0 rounded-md border border-surface-border bg-surface-subtle"
                      src={item.image}
                      alt={item.productName}
                    />
                    <span className="min-w-0">
                      <span className="block font-semibold text-ink">{item.productName}</span>
                      <span className="block text-xs text-ink-muted sm:hidden">
                        {item.quantity} × {formatCurrency(item.price)}
                      </span>
                      {reviewable &&
                        (reviewedIds.has(String(item.product)) ? (
                          <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-brand-700">
                            <Check size={12} aria-hidden="true" /> Đã đánh giá
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setReviewing({ productId: String(item.product), name: item.productName })}
                            className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-brand-600 hover:text-brand-700"
                          >
                            <Star size={12} aria-hidden="true" /> Đánh giá
                          </button>
                        ))}
                    </span>
                  </td>
                  <td className="hidden px-4 py-3 text-right text-ink-muted sm:table-cell">{formatCurrency(item.price)}</td>
                  <td className="hidden px-4 py-3 text-center text-ink-muted sm:table-cell">{item.quantity}</td>
                  <td className="ml-auto font-bold text-brand-600 sm:table-cell sm:px-4 sm:py-3 sm:text-right">
                    {formatCurrency(item.subtotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {order.note && (
            <p className="m-4 mt-0 rounded-md bg-surface-subtle p-3 text-sm text-ink-muted">
              <span className="font-semibold text-ink">Ghi chú:</span> {order.note}
            </p>
          )}
        </section>

        <div className="grid gap-5 md:grid-cols-2">
          <section className="rounded-lg border border-surface-border p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 font-display text-base font-bold text-ink">
                <MapPin size={17} className="text-brand-600" aria-hidden="true" /> Địa chỉ giao hàng
              </h3>
              {canEditAddress && (
                <Button size="sm" variant="secondary" icon={Pencil} onClick={openEditAddress}>
                  Chỉnh sửa
                </Button>
              )}
            </div>
            <p className="mt-3 text-sm font-semibold text-ink">
              {address.recipientName} · {address.phone}
            </p>
            <p className="mt-1 text-sm leading-6 text-ink-muted">
              {formatAddress(address)}
            </p>
          </section>

          <section className="rounded-lg border border-surface-border p-4">
            <h3 className="flex items-center gap-2 font-display text-base font-bold text-ink">
              <Wallet size={17} className="text-brand-600" aria-hidden="true" /> Thanh toán
            </h3>
            <dl className="mt-3 space-y-2 text-sm">
              <Row label="Phương thức">
                <span className="text-ink">
                  {PAYMENT_METHOD[order.paymentMethod]?.label || order.paymentMethod}
                </span>
              </Row>
              <Row label="Trạng thái">
                <span className="font-semibold text-ink">{paymentStatusLabel(order)}</span>
              </Row>
              {order.refund && (
                <Row label="Đã hoàn">
                  <span className="text-ink">
                    {formatCurrency(order.refund.amount)} · {formatDateTime(order.refund.refundedAt)}
                  </span>
                </Row>
              )}
            </dl>
          </section>
        </div>

        <section className="rounded-lg border border-surface-border p-4 md:ml-auto md:max-w-sm">
          <h3 className="font-display text-base font-bold text-ink">Tổng đơn hàng</h3>
          <dl className="mt-3 space-y-2.5 text-sm">
            <Row label="Tạm tính">{formatCurrency(order.subtotal)}</Row>
            <Row label="Phí giao hàng">{formatCurrency(order.shippingFee)}</Row>
            {order.discountAmount > 0 && (
              <Row label="Giảm giá voucher">
                <span className="text-brand-700">-{formatCurrency(order.discountAmount)}</span>
              </Row>
            )}
            <div className="flex items-baseline justify-between gap-4 border-t border-surface-border pt-3">
              <dt className="font-bold text-ink">Tổng cộng</dt>
              <dd className="text-lg font-bold text-brand-600">{formatCurrency(order.totalAmount)}</dd>
            </div>
          </dl>
        </section>
      </div>
      <Modal
        open={editingAddress}
        onClose={() => setEditingAddress(false)}
        title="Chỉnh sửa địa chỉ giao hàng"
        maxWidth="max-w-2xl"
      >
        <form className="-mx-1 grid max-h-[75vh] gap-4 overflow-y-auto px-1 pb-1 sm:grid-cols-2" onSubmit={handleSaveAddress}>
          {addressError && <ErrorMessage className="sm:col-span-2" message={addressError} />}
          {savedAddresses.length > 0 && (
            <div className="sm:col-span-2">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">Chọn nhanh từ sổ địa chỉ</p>
              <div className="flex flex-wrap gap-2">
                {savedAddresses.map((saved) => (
                  <button
                    key={saved._id}
                    type="button"
                    onClick={() => applySavedAddress(saved)}
                    className="rounded-md border border-surface-border bg-surface-subtle px-2.5 py-1.5 text-left text-xs text-ink transition-colors hover:border-brand-400 hover:bg-brand-50"
                  >
                    <span className="font-semibold">{saved.recipientName}</span> · {saved.phone}
                  </button>
                ))}
              </div>
            </div>
          )}
          <AddressFormFields
            idPrefix="order-address"
            value={addressForm}
            previous={previousLocation}
            onChange={(patch) => setAddressForm((current) => ({ ...current, ...patch }))}
          />
          <div className="flex justify-end gap-3 border-t border-surface-border pt-4 sm:col-span-2">
            <Button type="button" variant="secondary" onClick={() => setEditingAddress(false)}>
              Hủy
            </Button>
            <Button type="submit" disabled={savingAddress}>
              {savingAddress ? 'Đang lưu...' : 'Lưu thay đổi'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(reviewing)} onClose={() => setReviewing(null)} title="Đánh giá sản phẩm">
        <p className="mb-4 text-sm text-ink-muted">
          <span className="font-semibold text-ink">{reviewing?.name}</span> · đánh giá được hiển thị ngay sau khi gửi.
        </p>
        {reviewing && <ReviewForm key={reviewing.productId} id="order-review-comment" onSubmit={submitReview} />}
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingResponse)}
        onClose={() => setPendingResponse(null)}
        onConfirm={handleResponse}
        title={pendingResponse === 'return' ? 'Trả hàng' : 'Xác nhận đã nhận hàng'}
        message={
          pendingResponse === 'return'
            ? 'Bạn không muốn nhận đơn hàng này? Đơn sẽ chuyển sang Đã hủy, lượt voucher được hoàn lại và tiền được hoàn nếu bạn đã thanh toán.'
            : 'Xác nhận bạn đã nhận đủ hàng? Đơn hàng sẽ chuyển sang Đã giao.'
        }
        confirmLabel={pendingResponse === 'return' ? 'Trả hàng' : 'Đã nhận hàng'}
        danger={pendingResponse === 'return'}
      />

      <ConfirmDialog
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        onConfirm={handleCancel}
        title="Hủy đơn hàng"
        message="Bạn có chắc muốn hủy đơn hàng này? Tồn kho và lượt voucher sẽ được hoàn lại."
        confirmLabel="Hủy đơn"
        danger
      />
    </AccountLayout>
  );
}
