import { useEffect, useState } from 'react';
import PageContainer from '../../components/layout/PageContainer';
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
    <PageContainer>
      <p className="eyebrow">Ưu đãi</p>
      <h1 className="mt-3 font-display text-5xl text-forest">Voucher</h1>
      {loading ? (
        <Loading />
      ) : error ? (
        <div className="mt-6">
          <ErrorMessage message={error} />
        </div>
      ) : vouchers.length ? (
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {vouchers.map((voucher) => (
            <VoucherCard key={voucher._id} voucher={voucher} />
          ))}
        </div>
      ) : (
        <div className="mt-8">
          <EmptyState title="Hiện chưa có voucher" />
        </div>
      )}
    </PageContainer>
  );
}
