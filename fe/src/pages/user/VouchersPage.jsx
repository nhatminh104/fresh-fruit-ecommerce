import { useEffect, useState } from 'react';
import { Ticket } from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';
import Loading from '../../components/common/Loading';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import { getErrorMessage } from '../../utils/errorMessage';
import VoucherCard from '../../components/voucher/VoucherCard';
import { getVouchers } from '../../services/voucherService';

export default function VouchersPage() {
  const [vouchers, setVouchers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getVouchers()
      .then(({ data }) => setVouchers(data.data || []))
      .catch((err) => setError(getErrorMessage(err, 'Không thể tải danh sách voucher.')))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <PageHeader title="Voucher" crumbs={[{ label: 'Voucher' }]} />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex items-start gap-3 rounded-md border border-brand-100 bg-brand-50 p-4 text-sm text-ink-muted">
          <Ticket size={18} className="mt-0.5 shrink-0 text-brand-600" aria-hidden="true" />
          <p>Sao chép mã và nhập ở bước thanh toán. Hệ thống sẽ kiểm tra điều kiện đơn tối thiểu trước khi áp dụng.</p>
        </div>

        {loading ? (
          <Loading />
        ) : error ? (
          <div className="mt-6">
            <ErrorMessage message={error} />
          </div>
        ) : vouchers.length ? (
          <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {vouchers.map((voucher) => (
              <VoucherCard key={voucher._id} voucher={voucher} />
            ))}
          </div>
        ) : (
          <EmptyState icon={Ticket} title="Hiện chưa có voucher" className="mt-6" />
        )}
      </div>
    </>
  );
}
