import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';
import Loading from '../../components/common/Loading';
import ErrorMessage from '../../components/common/ErrorMessage';
import { getOrder } from '../../services/orderService';
import { getErrorMessage } from '../../utils/errorMessage';

// Kết quả lấy từ đơn hàng thật trên server, không tin tham số trên URL.
function describe(order) {
  if (order.status === 'cancelled') {
    return { tone: 'error', title: 'Đơn hàng đã bị hủy', text: 'Đơn hàng này đã được hủy.' };
  }
  if (order.paymentStatus === 'paid') {
    return {
      tone: 'success',
      title: 'Thanh toán thành công',
      text: 'Đơn hàng của bạn đã được ghi nhận. Chúng tôi sẽ liên hệ để xác nhận và giao hàng sớm nhất.',
    };
  }
  if (order.paymentMethod === 'cod') {
    return {
      tone: 'pending',
      title: 'Đặt hàng thành công',
      text: 'Đơn hàng của bạn đã được tạo. Vui lòng thanh toán khi nhận hàng.',
    };
  }
  return {
    tone: 'error',
    title: 'Thanh toán chưa hoàn tất',
    text: 'Đơn hàng đã được tạo nhưng chưa thanh toán. Bạn có thể thanh toán lại trong trang chi tiết đơn hàng.',
  };
}

// Đặt hàng COD thành công cũng là kết quả tốt → dùng tông xanh thương hiệu, chỉ khác biểu tượng.
const TONES = {
  success: { Icon: CheckCircle2, ring: 'bg-brand-50 text-brand-600', bar: 'bg-brand-500' },
  pending: { Icon: Clock, ring: 'bg-brand-50 text-brand-600', bar: 'bg-brand-500' },
  error: { Icon: XCircle, ring: 'bg-red-50 text-red-600', bar: 'bg-red-500' },
};

const CRUMBS = [{ label: 'Kết quả thanh toán' }];

export default function PaymentResultPage() {
  const [params] = useSearchParams();
  const orderId = params.get('orderId');
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(Boolean(orderId));
  const [error, setError] = useState('');

  useEffect(() => {
    if (!orderId) return undefined;
    let active = true;
    getOrder(orderId)
      .then(({ data }) => {
        if (active) setOrder(data.data);
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err, 'Không thể tải đơn hàng.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [orderId]);

  if (loading)
    return (
      <>
        <PageHeader title="Kết quả thanh toán" crumbs={CRUMBS} />
        <Loading />
      </>
    );

  const result = order
    ? describe(order)
    : { tone: 'error', title: 'Không tìm thấy đơn hàng', text: 'Vui lòng kiểm tra lại trong danh sách đơn hàng của bạn.' };
  const tone = TONES[result.tone];

  return (
    <>
      <PageHeader title="Kết quả thanh toán" crumbs={CRUMBS} />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-xl overflow-hidden rounded-lg border border-surface-border bg-white text-center shadow-card">
          <div className={`h-1.5 ${tone.bar}`} aria-hidden="true" />
          <div className="p-6 sm:p-10">
            {error && (
              <div className="mb-6 text-left">
                <ErrorMessage message={error} />
              </div>
            )}
            <span className={`mx-auto grid h-20 w-20 place-items-center rounded-full ${tone.ring}`}>
              <tone.Icon size={44} aria-hidden="true" />
            </span>
            <h2 className="mt-5 font-display text-2xl font-bold text-ink sm:text-3xl">{result.title}</h2>
            {order && (
              <p className="mt-3 inline-flex items-center gap-2 rounded-md bg-surface-subtle px-3 py-1.5 text-sm text-ink-muted">
                Mã đơn: <strong className="font-bold text-ink">{order.orderCode}</strong>
              </p>
            )}
            <p className="mt-4 text-sm leading-relaxed text-ink-muted">{result.text}</p>
            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
              {order && (
                <Link className="btn-secondary" to={`/orders/${order._id}`}>
                  Xem chi tiết đơn hàng
                </Link>
              )}
              <Link className="btn-primary" to="/orders">
                Đơn hàng của tôi
              </Link>
            </div>
            <Link to="/products" className="mt-5 inline-block text-sm font-semibold text-brand-600 hover:text-brand-700">
              Tiếp tục mua sắm
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
