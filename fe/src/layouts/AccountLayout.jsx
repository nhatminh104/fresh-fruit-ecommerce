import { NavLink, useNavigate } from 'react-router-dom';
import { Heart, LogOut, MapPin, Package, Star, User } from 'lucide-react';
import PageHeader from '../components/layout/PageHeader';
import { useAuth } from '../hooks/useAuth';

const MENU = [
  { to: '/profile', label: 'Hồ sơ tài khoản', icon: User },
  { to: '/orders', label: 'Đơn hàng của tôi', icon: Package },
  { to: '/addresses', label: 'Sổ địa chỉ', icon: MapPin },
  { to: '/wishlist', label: 'Yêu thích', icon: Heart },
  { to: '/reviews', label: 'Đánh giá của tôi', icon: Star },
];

// Khung trang tài khoản: dải tiêu đề, menu trái (mobile: hàng cuộn ngang phía trên), nội dung phải.
// crumbs mặc định là [{ label: title }]; truyền khi có cấp trung gian (ví dụ Đơn hàng > #123).
export default function AccountLayout({ title, crumbs, actions, children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  // Chờ đăng xuất xong (user = null) rồi mới sang /login: chuyển sớm thì trang đăng nhập còn thấy user và đẩy về trang chủ.
  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };
  const item = ({ isActive }) =>
    `flex shrink-0 items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors ${
      isActive ? 'bg-brand-500 font-bold text-white' : 'text-ink hover:bg-brand-50 hover:text-brand-600'
    }`;

  return (
    <>
      <PageHeader title={title} crumbs={crumbs || [{ label: 'Tài khoản', to: '/profile' }, { label: title }]} />
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[16rem_1fr] lg:px-8">
        <aside className="min-w-0">
          <div className="rounded-lg border border-surface-border bg-white p-3">
            <div className="mb-2 hidden items-center gap-3 border-b border-surface-border px-2 pb-3 lg:flex">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand-500 text-base font-bold text-white">
                {(user?.fullName || 'U')[0].toUpperCase()}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold text-ink">{user?.fullName || 'Tài khoản'}</span>
                <span className="block truncate text-xs text-ink-muted">{user?.email}</span>
              </span>
            </div>
            <nav aria-label="Tài khoản" className="flex gap-1 overflow-x-auto [scrollbar-width:none] lg:flex-col">
              {MENU.map(({ to, label, icon: Icon }) => (
                <NavLink key={to} to={to} className={item}>
                  <Icon size={17} aria-hidden="true" /> {label}
                </NavLink>
              ))}
              <button type="button" onClick={handleLogout} className="flex shrink-0 items-center gap-3 rounded-md px-3 py-2.5 text-sm text-red-600 hover:bg-red-50 lg:mt-1 lg:border-t lg:border-surface-border">
                <LogOut size={17} aria-hidden="true" /> Đăng xuất
              </button>
            </nav>
          </div>
        </aside>

        <section className="min-w-0 rounded-lg border border-surface-border bg-white p-5 sm:p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-surface-border pb-4">
            <h2 className="font-display text-xl font-bold text-ink">{title}</h2>
            {actions}
          </div>
          {children}
        </section>
      </div>
    </>
  );
}
