import { useSearchParams } from 'react-router-dom';
import { Inbox, Star } from 'lucide-react';
import { AdminPage } from '../../components/admin/AdminUI';
import ContactsPanel from '../../components/admin/ContactsPanel';
import ReviewsPanel from '../../components/admin/ReviewsPanel';

const SECTIONS = [
  { value: 'reviews', label: 'Đánh giá', icon: Star },
  { value: 'contacts', label: 'Liên hệ', icon: Inbox },
];

// Trang "Đánh giá & Liên hệ": hai mục chăm sóc khách hàng chung một trang, chọn bằng ?tab=contacts.
export default function Reviews() {
  const [searchParams, setSearchParams] = useSearchParams();
  const section = searchParams.get('tab') === 'contacts' ? 'contacts' : 'reviews';
  return (
    <AdminPage>
      <div role="tablist" aria-label="Mục" className="flex gap-1 border-b border-surface-border">
        {SECTIONS.map(({ value, label, icon: Icon }) => {
          const active = value === section;
          return (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSearchParams(value === 'reviews' ? {} : { tab: value }, { replace: true })}
              className={`-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-bold transition-colors ${
                active ? 'border-brand-500 text-brand-700' : 'border-transparent text-ink-muted hover:text-ink'
              }`}
            >
              <Icon size={16} aria-hidden="true" /> {label}
            </button>
          );
        })}
      </div>
      {section === 'reviews' ? <ReviewsPanel /> : <ContactsPanel />}
    </AdminPage>
  );
}
