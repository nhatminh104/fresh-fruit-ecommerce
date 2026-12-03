import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare } from 'lucide-react';
import AccountLayout from '../../layouts/AccountLayout';
import Loading from '../../components/common/Loading';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import ProductImage from '../../components/common/ProductImage';
import RatingStars from '../../components/product/RatingStars';
import { getErrorMessage } from '../../utils/errorMessage';
import { getMyReviews } from '../../services/reviewService';

export default function ReviewsPage() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getMyReviews()
      .then(({ data }) => setReviews(data.data || []))
      .catch((err) => setError(getErrorMessage(err, 'Không thể tải đánh giá của bạn.')))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AccountLayout title="Đánh giá của tôi">
      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorMessage message={error} />
      ) : reviews.length ? (
        <ul className="divide-y divide-surface-border rounded-lg border border-surface-border">
          {reviews.map((review) => {
            const productLink = `/products/${review.product?._id || review.product}`;
            const productName = review.product?.name || 'Sản phẩm';
            return (
              <li key={review._id} className="flex gap-3 p-4 sm:gap-4">
                <Link to={productLink} className="shrink-0" tabIndex={-1} aria-hidden="true">
                  <ProductImage
                    className="h-16 w-16 rounded-md border border-surface-border bg-surface-subtle"
                    src={review.product?.images?.[0]}
                    alt=""
                  />
                </Link>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <Link to={productLink} className="font-semibold text-ink hover:text-brand-600">
                      {productName}
                    </Link>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        review.isApproved
                          ? 'bg-brand-50 text-brand-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                      title={review.isApproved ? 'Đã hiển thị công khai' : 'Đang chờ quản trị viên duyệt'}
                    >
                      {review.isApproved ? 'Đã duyệt' : 'Chờ duyệt'}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <RatingStars rating={{ average: review.rating, count: 1 }} showCount={false} size={14} />
                    {review.createdAt && (
                      <span className="text-xs text-ink-light">
                        {new Date(review.createdAt).toLocaleDateString('vi-VN')}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-sm leading-6 text-ink-muted">{review.comment || 'Không có nhận xét.'}</p>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState icon={MessageSquare} title="Bạn chưa có đánh giá nào" />
      )}
    </AccountLayout>
  );
}
