import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Check, ShieldCheck } from 'lucide-react';

const IMAGE = 'https://images.unsplash.com/photo-1610832958506-aa56368176cf?auto=format&fit=crop&w=1200&q=80';
const PERKS = ['Miễn phí giao hàng cho đơn từ 500.000đ', 'Thanh toán khi nhận hàng (COD)', 'Đổi trả trong 24h nếu hư hỏng, sai đơn'];

// Đăng nhập / đăng ký / quên mật khẩu của khách: nằm trong header + footer cửa hàng (MainLayout),
// nội dung là một thẻ 2 cột: ảnh trái cây + lợi ích bên trái, form bên phải. Mobile: ảnh thu thành dải ngắn phía trên.
export default function ShopAuthLayout() {
  const { pathname } = useLocation();
  const showTabs = pathname === '/login' || pathname === '/register';
  const tab = ({ isActive }) =>
    `flex-1 rounded-md py-2 text-center text-sm font-bold transition-colors ${isActive ? 'bg-white text-brand-700 shadow-subtle' : 'text-ink-muted hover:text-brand-700'}`;

  return (
    <section className="bg-surface-subtle py-8 sm:py-12">
      <div className="mx-auto w-full max-w-5xl px-4 sm:px-6">
        <div className="grid overflow-hidden rounded-2xl border border-surface-border bg-white shadow-card lg:grid-cols-[1fr_1.05fr]">
          <div className="relative h-44 overflow-hidden bg-brand-600 sm:h-56 lg:h-auto lg:min-h-[600px]">
            <img src={IMAGE} alt="" className="absolute inset-0 h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-brand-900/95 via-brand-900/45 to-brand-900/5" aria-hidden="true" />
            <div className="relative flex h-full flex-col justify-end p-6 text-white sm:p-8 lg:p-10">
              <p className="font-script text-3xl leading-tight sm:text-4xl lg:text-5xl">Tươi ngon mỗi ngày</p>
              <p className="mt-2 max-w-sm text-sm text-white/90 sm:text-base">Trái cây tuyển chọn theo mùa, giao tận nhà.</p>
              <ul className="mt-6 hidden space-y-2.5 text-sm lg:block">
                {PERKS.map((text) => (
                  <li key={text} className="flex items-center gap-2.5">
                    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white/20">
                      <Check size={13} aria-hidden="true" />
                    </span>
                    {text}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="flex flex-col justify-center px-5 py-8 sm:px-10 sm:py-10 lg:px-12">
            <div className="mx-auto w-full max-w-md">
              {showTabs && (
                <nav aria-label="Tài khoản" className="mb-7 flex gap-1 rounded-lg bg-surface-muted p-1">
                  <NavLink to="/login" className={tab}>
                    Đăng nhập
                  </NavLink>
                  <NavLink to="/register" className={tab}>
                    Đăng ký
                  </NavLink>
                </nav>
              )}
              <Outlet />
              <p className="mt-8 flex items-center justify-center gap-1.5 border-t border-surface-border pt-5 text-xs text-ink-muted">
                <ShieldCheck size={14} className="text-brand-600" aria-hidden="true" />
                <span>
                  Xem{' '}
                  <Link to="/terms" className="font-semibold text-brand-600 hover:underline">Điều khoản</Link> và{' '}
                  <Link to="/privacy-policy" className="font-semibold text-brand-600 hover:underline">Chính sách bảo mật</Link>
                </span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
