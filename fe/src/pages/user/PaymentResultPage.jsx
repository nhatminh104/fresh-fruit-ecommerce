import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import PageContainer from '../../components/layout/PageContainer';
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

const ICONS = {
  success: <CheckCircle2 size={56} className="mx-auto text-leaf" aria-hidden="true" />,
  pending: <Clock size={56} className="mx-auto text-accent" aria-hidden="true" />,
  error: <XCircle size={56} className="mx-auto text-red-500" aria-hidden="true" />,
};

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
      <PageContainer>
        <Loading />
      </PageContainer>
    );

  const result = order
    ? describe(order)
    : { tone: 'error', title: 'Không tìm thấy đơn hàng', text: 'Vui lòng kiểm tra lại trong danh sách đơn hàng của bạn.' };

  return (
    <PageContainer>
      <div className="mx-auto max-w-xl rounded-3xl bg-white p-10 text-center shadow-card">
        {error && (
          <div className="mb-6 text-left">
            <ErrorMessage message={error} />
          </div>
        )}
        {ICONS[result.tone]}
        <h1 className="mt-5 font-display text-4xl text-forest">{result.title}</h1>
        {order && <p className="mt-2 text-sm font-semibold text-slate-500">Mã đơn: {order.orderCode}</p>}
        <p className="mt-4 text-slate-500">{result.text}</p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          {order && (
            <Link className="btn-secondary" to={`/orders/${order._id}`}>
              Xem chi tiết đơn hàng
            </Link>
          )}
          <Link className="btn-primary" to="/orders">
            Đơn hàng của tôi
          </Link>
        </div>
      </div>
    </PageContainer>
  );
}
