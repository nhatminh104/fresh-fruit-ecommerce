import { useState } from 'react';
import { Star } from 'lucide-react';
import Button from '../common/Button';
import ErrorMessage from '../common/ErrorMessage';
import { getErrorMessage } from '../../utils/errorMessage';

// Form chấm sao + nội dung. onSubmit({ rating, comment }) ném lỗi thì hiện lỗi; thành công thì xóa nội dung.
export default function ReviewForm({ onSubmit, id = 'review-comment', fallbackError = 'Không thể gửi đánh giá.' }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onSubmit({ rating, comment });
      setComment('');
    } catch (err) {
      setError(getErrorMessage(err, fallbackError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <ErrorMessage message={error} />}
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <button type="button" key={star} onClick={() => setRating(star)} aria-label={`Chọn ${star} sao`} aria-pressed={star === rating} className="p-0.5">
            <Star size={24} className={star <= rating ? 'fill-accent text-accent' : 'text-surface-border'} />
          </button>
        ))}
        <span className="ml-2 text-xs font-bold text-ink-muted">{rating}/5</span>
      </div>
      <div>
        <label htmlFor={id} className="mb-1.5 block text-xs font-bold text-ink-muted">
          Nội dung *
        </label>
        <textarea
          id={id}
          rows={4}
          required
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Độ tươi, vị ngọt, cách đóng gói..."
          className="w-full rounded-md border border-surface-border bg-white p-3 text-sm text-ink outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
        />
      </div>
      <Button type="submit" loading={submitting} disabled={!comment.trim() || submitting} className="w-full">
        Gửi đánh giá
      </Button>
    </form>
  );
}
