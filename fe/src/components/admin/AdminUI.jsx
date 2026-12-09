// Khối dựng dùng chung cho các trang admin: cùng thẻ, bảng, ô nhập, nhãn trạng thái với Dashboard.
// Tiêu đề trang đã nằm ở topbar (AdminHeader), nên trang chỉ có dòng mô tả ngắn + nút thao tác.

import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { inputCls } from './adminStyles';

export function AdminPage({ children, className = '' }) {
  return <div className={`mx-auto w-full max-w-7xl space-y-5 ${className}`}>{children}</div>;
}

export function PageIntro({ children, actions }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-ink-muted">{children}</p>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ title, subtitle, action, children, className = '', bodyClassName = 'p-5' }) {
  return (
    <section className={`rounded-xl border border-surface-border bg-white shadow-subtle ${className}`}>
      {(title || action) && (
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-border px-5 py-4">
          <div className="min-w-0">
            {title && <h2 className="font-display text-base font-bold text-ink">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-ink-muted">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

const TONES = {
  brand: 'bg-brand-50 text-brand-700 ring-brand-100',
  info: 'bg-sky-50 text-sky-800 ring-sky-100',
  warning: 'bg-accent-light text-amber-900 ring-amber-100',
  danger: 'bg-sale-light text-sale ring-orange-100',
  violet: 'bg-violet-50 text-violet-800 ring-violet-100',
  neutral: 'bg-surface-muted text-ink-muted ring-surface-border',
};

export function Badge({ tone = 'neutral', children, dot = false }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ring-inset ${TONES[tone] || TONES.neutral}`}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />}
      {children}
    </span>
  );
}

// Thẻ số liệu nhỏ đầu trang danh sách (chỉ số đếm thật từ dữ liệu đã tải).
export function StatTile({ icon: Icon, label, value, tone = 'brand', hint }) {
  const iconTone = {
    brand: 'bg-brand-50 text-brand-600',
    warning: 'bg-accent-light text-amber-800',
    danger: 'bg-sale-light text-sale',
    info: 'bg-sky-50 text-sky-700',
    neutral: 'bg-surface-muted text-ink-muted',
  }[tone];
  return (
    <div className="flex items-center gap-3 rounded-xl border border-surface-border bg-white p-4 shadow-subtle">
      {Icon && (
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${iconTone}`}>
          <Icon size={18} aria-hidden="true" />
        </span>
      )}
      <div className="min-w-0">
        <p className="truncate text-xs font-semibold text-ink-muted">{label}</p>
        <p className="font-display text-xl font-bold text-ink">{value}</p>
        {hint && <p className="truncate text-[11px] text-ink-light">{hint}</p>}
      </div>
    </div>
  );
}

// Tab lọc dạng viên có số đếm (VD trạng thái đơn hàng).
export function FilterTabs({ tabs, value, onChange, label = 'Bộ lọc' }) {
  return (
    <div role="tablist" aria-label={label} className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.value)}
            className={`inline-flex shrink-0 items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
              active ? 'bg-brand-500 text-white' : 'bg-white text-ink-muted ring-1 ring-inset ring-surface-border hover:text-brand-700'
            }`}
          >
            {tab.label}
            {tab.count != null && (
              <span className={`rounded-full px-1.5 text-[10px] ${active ? 'bg-white/25 text-white' : 'bg-surface-muted text-ink-muted'}`}>{tab.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function EmptyRow({ colSpan, children }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-5 py-12 text-center text-sm text-ink-muted">
        {children}
      </td>
    </tr>
  );
}

// Chân bảng: "Hiển thị from–to / total noun" + nút trang (chỉ hiện khi có hơn 1 trang).
export function ListPagination({ page, totalPages, from, to, total, noun, onPage }) {
  if (!total) return null;
  const pageBtn = 'grid h-8 w-8 place-items-center rounded-md border border-surface-border bg-white text-ink hover:border-brand-400 disabled:opacity-40';
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-surface-border px-5 py-3 text-xs text-ink-muted">
      <p>
        Hiển thị {from}–{to} / {total} {noun}
      </p>
      {totalPages > 1 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} className={pageBtn} aria-label="Trang trước">
            <ChevronLeft size={14} />
          </button>
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => onPage(n)}
              aria-current={n === page ? 'page' : undefined}
              className={`h-8 min-w-8 rounded-md px-2 font-bold ${n === page ? 'bg-brand-500 text-white' : 'border border-surface-border bg-white text-ink hover:border-brand-400'}`}
            >
              {n}
            </button>
          ))}
          <button type="button" disabled={page >= totalPages} onClick={() => onPage(page + 1)} className={pageBtn} aria-label="Trang sau">
            <ChevronRight size={14} />
          </button>
        </div>
      )}
    </div>
  );
}

// Ô tìm kiếm của bảng admin: icon kính lúp, nút xóa nhanh khi đang có chữ.
export function SearchBox({ value, onChange, label = 'Tìm kiếm', placeholder = 'Tìm kiếm...', className = '' }) {
  return (
    <div className={`relative ${className}`}>
      <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-light" aria-hidden="true" />
      <input
        type="search"
        value={value}
        aria-label={label}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className={`${inputCls} py-2 pl-9 pr-9`}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink-muted hover:bg-surface-muted hover:text-ink"
          aria-label="Xóa tìm kiếm"
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}
