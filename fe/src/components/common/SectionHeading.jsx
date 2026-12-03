import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';

// Tiêu đề section kiểu mẫu: chữ đậm căn trái, bên phải là link "xem thêm" và/hoặc mũi tên cuộn.
export default function SectionHeading({ title, link, linkLabel = 'Xem tất cả', onPrev, onNext, children, as: Tag = 'h2' }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3 border-b border-surface-border pb-3">
      <Tag className="font-display text-xl font-bold text-ink sm:text-2xl">{title}</Tag>
      <div className="flex items-center gap-3">
        {children}
        {link && (
          <Link to={link} className="text-xs font-bold text-brand-600 hover:text-brand-700">
            {linkLabel}
          </Link>
        )}
        {(onPrev || onNext) && (
          <div className="flex gap-1">
            <button type="button" onClick={onPrev} className="grid h-7 w-7 place-items-center rounded-md border border-surface-border text-ink hover:border-brand-400 hover:text-brand-600" aria-label="Xem mục trước">
              <ChevronLeft size={16} />
            </button>
            <button type="button" onClick={onNext} className="grid h-7 w-7 place-items-center rounded-md border border-surface-border text-ink hover:border-brand-400 hover:text-brand-600" aria-label="Xem mục tiếp">
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
