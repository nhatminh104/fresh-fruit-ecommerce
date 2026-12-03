import { Link } from 'react-router-dom';
import { Quote } from 'lucide-react';
import ScrollRow from '../common/ScrollRow';
import RatingStars from '../product/RatingStars';

// Cảm nhận khách hàng: lấy từ đánh giá đã duyệt, không viết thêm lời khen giả.
export default function Testimonials({ reviews }) {
  return (
    <ScrollRow
      title="Khách hàng nói gì"
      link="/reviews"
      linkLabel="Xem tất cả đánh giá"
      items={reviews.filter((review) => review.comment)}
      itemClassName="w-[85%] sm:w-1/2 lg:w-1/3"
      renderItem={(review) => (
        <figure className="flex h-full flex-col rounded-lg border border-surface-border bg-brand-50/60 p-5">
          <Quote size={28} className="text-brand-300" aria-hidden="true" />
          <RatingStars rating={{ average: review.rating, count: 1 }} showCount={false} className="mt-2" />
          <blockquote className="mt-2 line-clamp-4 flex-1 text-sm leading-relaxed text-ink">{review.comment}</blockquote>
          <figcaption className="mt-4 flex items-center gap-3 border-t border-surface-border pt-3">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-brand-500 text-sm font-bold text-white">
              {(review.user?.fullName || 'K')[0].toUpperCase()}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-bold text-ink">{review.user?.fullName || 'Khách hàng'}</span>
              {review.product?.name && (
                <Link to={`/products/${review.product.slug || review.product._id}`} className="block truncate text-xs text-brand-600 hover:underline">
                  {review.product.name}
                </Link>
              )}
            </span>
          </figcaption>
        </figure>
      )}
    />
  );
}
