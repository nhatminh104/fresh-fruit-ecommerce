import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

// Dải tiêu đề trang con: nền xanh nhạt, tên trang, đường dẫn "Trang chủ / ... / Trang hiện tại".
// crumbs: [{ label, to? }] — mục cuối là trang hiện tại (không có link).
export default function PageHeader({ title, crumbs = [] }) {
  const trail = [{ label: 'Trang chủ', to: '/' }, ...crumbs];
  return (
    <div className="border-b border-brand-100 bg-brand-50">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">{title}</h1>
        <nav aria-label="Đường dẫn" className="mt-1.5">
          <ol className="flex flex-wrap items-center gap-1 text-xs text-ink-muted">
            {trail.map((crumb, index) => {
              const last = index === trail.length - 1;
              return (
                <li key={`${crumb.label}-${index}`} className="flex items-center gap-1">
                  {crumb.to && !last ? (
                    <Link to={crumb.to} className="hover:text-brand-600">
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className={last ? 'font-semibold text-brand-700' : ''} aria-current={last ? 'page' : undefined}>
                      {crumb.label}
                    </span>
                  )}
                  {!last && <ChevronRight size={12} aria-hidden="true" />}
                </li>
              );
            })}
          </ol>
        </nav>
      </div>
    </div>
  );
}
