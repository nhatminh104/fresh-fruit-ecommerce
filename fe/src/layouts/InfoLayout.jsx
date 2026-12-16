import { NavLink } from 'react-router-dom';
import { Headphones, Mail } from 'lucide-react';
import PageHeader from '../components/layout/PageHeader';
import { HOTLINE, HOTLINE_TEL, SUPPORT_EMAIL } from '../constants/contact';

const LINKS = [
  { to: '/about', label: 'Về chúng tôi' },
  { to: '/contact', label: 'Liên hệ' },
  { to: '/faq', label: 'Câu hỏi thường gặp' },
  { to: '/shipping-policy', label: 'Chính sách giao hàng' },
  { to: '/return-policy', label: 'Chính sách đổi trả' },
  { to: '/privacy-policy', label: 'Chính sách bảo mật' },
  { to: '/terms', label: 'Điều khoản dịch vụ' },
];

// Khung trang nội dung / chính sách: menu liên kết bên trái, bài viết bên phải.
// Mobile: menu xuống dưới bài viết.
export default function InfoLayout({ title, children }) {
  return (
    <>
      <PageHeader title={title} crumbs={[{ label: title }]} />
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[16rem_1fr] lg:px-8">
        <aside className="order-2 space-y-6 lg:order-1">
          <nav aria-label="Thông tin" className="rounded-lg border border-surface-border bg-white p-4">
            <h2 className="border-b border-surface-border pb-3 font-display text-lg font-bold text-ink">Thông tin</h2>
            <ul className="mt-2 space-y-0.5">
              {LINKS.map((link) => (
                <li key={link.to}>
                  <NavLink
                    to={link.to}
                    className={({ isActive }) =>
                      `block rounded px-3 py-2 text-sm ${isActive ? 'bg-brand-50 font-bold text-brand-700' : 'text-ink hover:bg-brand-50 hover:text-brand-600'}`
                    }
                  >
                    {link.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className="rounded-lg bg-brand-600 p-5 text-white">
            <p className="font-script text-2xl">Cần hỗ trợ?</p>
            <a href={HOTLINE_TEL} className="mt-3 flex items-center gap-2 text-lg font-bold hover:underline">
              <Headphones size={20} aria-hidden="true" /> {HOTLINE}
            </a>
            <p className="text-xs text-white/90">8:00 – 21:00 mỗi ngày</p>
            <p className="mt-3 flex items-center gap-2 text-sm">
              <Mail size={16} aria-hidden="true" /> {SUPPORT_EMAIL}
            </p>
          </div>
        </aside>
        <article className="order-1 min-w-0 rounded-lg border border-surface-border bg-white p-5 sm:p-8 lg:order-2">{children}</article>
      </div>
    </>
  );
}
