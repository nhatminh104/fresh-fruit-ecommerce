import { Star } from 'lucide-react';

// Sao đánh giá: chỉ tô theo điểm thật; chưa có đánh giá thì ghi rõ, không hiện 5 sao mặc định.
export default function RatingStars({ rating, size = 13, showCount = true, className = '' }) {
  const average = rating?.average;
  const count = rating?.count || 0;
  if (!average) {
    return <p className={`text-[11px] text-ink-light ${className}`}>Chưa có đánh giá</p>;
  }
  const filled = Math.round(average);
  return (
    <div className={`flex items-center gap-1 ${className}`} aria-label={`${average} trên 5 sao, ${count} đánh giá`}>
      <span className="flex" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((i) => (
          <Star key={i} size={size} className={i <= filled ? 'fill-accent text-accent' : 'text-surface-border'} />
        ))}
      </span>
      {showCount && <span className="text-[11px] text-ink-muted">({count})</span>}
    </div>
  );
}
