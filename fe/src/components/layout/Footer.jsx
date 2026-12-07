import { Link } from 'react-router-dom';
import { Mail, MapPin, Phone } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useCategories } from '../../hooks/useCategories';
import ServiceStrip from '../common/ServiceStrip';
import { Logo } from './Header';
import { SUPPORT_EMAIL } from '../../constants/contact';

const SUPPORT_LINKS = [
  { label: 'Chính sách giao hàng', to: '/shipping-policy' },
  { label: 'Chính sách đổi trả', to: '/return-policy' },
  { label: 'Chính sách bảo mật', to: '/privacy-policy' },
  { label: 'Điều khoản dịch vụ', to: '/terms' },
  { label: 'Câu hỏi thường gặp', to: '/faq' },
  { label: 'Liên hệ', to: '/contact' },
];

const ACCOUNT_LINKS = [
  { label: 'Hồ sơ tài khoản', to: '/profile' },
  { label: 'Đơn hàng của tôi', to: '/orders' },
  { label: 'Sổ địa chỉ', to: '/addresses' },
  { label: 'Yêu thích', to: '/wishlist' },
  { label: 'Giỏ hàng', to: '/cart' },
];

function Column({ title, children }) {
  return (
    <div>
      <h3 className="footer-title text-ink">{title}</h3>
      <ul className="mt-4 space-y-2.5 text-sm">{children}</ul>
    </div>
  );
}

export default function Footer({ showServices = true }) {
  const { isAdmin } = useAuth();
  const categories = useCategories().slice(0, 6);

  return (
    <footer className="mt-16">
      {showServices && (
        <div className="mx-auto max-w-7xl px-4 pb-10 sm:px-6 lg:px-8">
          <ServiceStrip />
        </div>
      )}

      <div className="border-t border-brand-100 bg-brand-50">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-8 px-4 py-12 sm:px-6 lg:grid-cols-[1.6fr_1fr_1fr_1fr_1fr] lg:px-8">
          <div className="col-span-2 space-y-4 lg:col-span-1">
            <Logo />
            <p className="max-w-xs text-sm leading-relaxed text-ink-muted">
              Trái cây tươi tuyển chọn theo mùa, đóng gói cẩn thận và giao tận nơi. Dự án demo thương mại điện tử.
            </p>
            <ul className="space-y-2 text-sm text-ink-muted">
              <li className="flex items-center gap-2">
                <Phone size={16} className="shrink-0 text-brand-500" aria-hidden="true" />
                <span>
                  Hotline <strong className="text-ink">1900 2025</strong> (8:00 – 21:00)
                </span>
              </li>
              <li className="flex items-center gap-2">
                <Mail size={16} className="shrink-0 text-brand-500" aria-hidden="true" />
                <span>{SUPPORT_EMAIL}</span>
              </li>
              <li className="flex items-start gap-2">
                <MapPin size={16} className="mt-0.5 shrink-0 text-brand-500" aria-hidden="true" />
                <span>Số 1 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh</span>
              </li>
            </ul>
          </div>

          <Column title="Danh mục">
            {categories.map((cat) => (
              <li key={cat._id}>
                <Link to={`/products?category=${cat.slug}`} className="footer-link">
                  {cat.name}
                </Link>
              </li>
            ))}
          </Column>

          <Column title="Hỗ trợ">
            {SUPPORT_LINKS.map((link) => (
              <li key={link.to}>
                <Link to={link.to} className="footer-link">
                  {link.label}
                </Link>
              </li>
            ))}
          </Column>

          {!isAdmin && (
            <Column title="Tài khoản">
              {ACCOUNT_LINKS.map((link) => (
                <li key={link.to}>
                  <Link to={link.to} className="footer-link">
                    {link.label}
                  </Link>
                </li>
              ))}
            </Column>
          )}

          <div>
            <h3 className="footer-title text-ink">Thanh toán</h3>
            <div className="mt-4 flex flex-wrap gap-2">
              <span className="rounded border border-surface-border bg-white px-3 py-1.5 text-xs font-bold text-ink">COD</span>
              <span className="rounded border border-surface-border bg-white px-3 py-1.5 text-xs font-bold text-ink">Mock</span>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-ink-muted">Trả tiền khi nhận hàng hoặc thanh toán mô phỏng.</p>
          </div>
        </div>
      </div>

      <div className="bg-brand-600 text-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-4 text-xs sm:flex-row sm:px-6 lg:px-8">
          <p>© 2026 Fresh. Dự án demo.</p>
          <div className="flex gap-4">
            <Link to="/privacy-policy" className="hover:underline">
              Bảo mật
            </Link>
            <Link to="/terms" className="hover:underline">
              Điều khoản
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
