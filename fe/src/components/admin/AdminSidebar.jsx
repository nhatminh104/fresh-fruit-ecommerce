import { Link, NavLink, useLocation } from 'react-router-dom';
import { Boxes, LayoutDashboard, LogOut, Package, ShoppingCart, Star, Store, Tags, Ticket, Users, X } from 'lucide-react';
import { Logo } from '../layout/Header';

const GROUPS = [
  { label: 'Tổng quan', items: [['/admin', 'Dashboard', LayoutDashboard]] },
  {
    label: 'Bán hàng',
    items: [
      ['/admin/orders', 'Đơn hàng', ShoppingCart],
      ['/admin/vouchers', 'Voucher', Ticket],
    ],
  },
  {
    label: 'Hàng hóa',
    items: [
      ['/admin/products', 'Sản phẩm', Package],
      ['/admin/categories', 'Danh mục', Tags],
      ['/admin/inventory', 'Tồn kho', Boxes],
    ],
  },
  {
    label: 'Khách hàng',
    items: [
      ['/admin/users', 'Người dùng', Users],
      ['/admin/reviews', 'Đánh giá & Liên hệ', Star],
    ],
  },
];

const badgeCls = (isActive) => `min-w-5 rounded-full px-1.5 text-center text-[11px] font-bold ${isActive ? 'bg-white text-brand-700' : 'bg-sale text-white'}`;

// Sidebar admin: desktop cố định bên trái; mobile là drawer trượt từ trái.
// badges[to] = { count, to?, label? }: có `to` thì badge là link riêng (vd. mở thẳng tab Liên hệ).
export default function AdminSidebar({ open = false, onClose, onLogout, badges = {} }) {
  const { pathname } = useLocation();
  const item = ({ isActive }) =>
    `flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-semibold transition-colors ${
      isActive ? 'bg-brand-500 text-white shadow-subtle' : 'text-ink-muted hover:bg-brand-50 hover:text-brand-700'
    }`;

  return (
    <>
      {open && <button type="button" className="fixed inset-0 z-30 bg-ink/40 lg:hidden" onClick={onClose} aria-label="Đóng menu" />}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-surface-border bg-white transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="Menu quản trị"
      >
        <div className="flex h-16 items-center justify-between border-b border-surface-border px-5">
          <Logo />
          <button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-md text-ink-muted hover:bg-surface-subtle lg:hidden" aria-label="Đóng menu">
            <X size={18} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4">
          {GROUPS.map((group) => (
            <div key={group.label} className="mb-5">
              <p className="px-3 pb-2 text-[11px] font-bold uppercase tracking-widest text-ink-light">{group.label}</p>
              <ul className="space-y-1">
                {group.items.map(([to, label, Icon]) => {
                  const badge = badges[to] || {};
                  const count = badge.count > 0 ? badge.count : 0;
                  // Badge có link riêng nằm ngoài NavLink (không lồng <a> trong <a>), nên tự suy trạng thái active như NavLink.
                  const active = to === '/admin' ? pathname === to : pathname === to || pathname.startsWith(`${to}/`);
                  return (
                    <li key={to} className="relative">
                      <NavLink to={to} end={to === '/admin'} onClick={onClose} className={item}>
                        {({ isActive }) => (
                          <>
                            <Icon size={18} className="shrink-0" aria-hidden="true" />
                            <span className="flex-1 truncate">{label}</span>
                            {count > 0 && !badge.to && <span className={badgeCls(isActive)}>{count}</span>}
                            {count > 0 && badge.to && <span className="invisible min-w-5 px-1.5 text-[11px]" aria-hidden="true">{count}</span>}
                          </>
                        )}
                      </NavLink>
                      {count > 0 && badge.to && (
                        <Link
                          to={badge.to}
                          onClick={onClose}
                          className={`absolute right-3 top-1/2 -translate-y-1/2 hover:opacity-80 ${badgeCls(active)}`}
                          aria-label={`${badge.label || label}: ${count}`}
                          title={badge.label}
                        >
                          {count}
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="space-y-1 border-t border-surface-border p-3">
          <NavLink to="/" className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-semibold text-ink-muted hover:bg-brand-50 hover:text-brand-700">
            <Store size={18} aria-hidden="true" /> Xem cửa hàng
          </NavLink>
          <button type="button" onClick={onLogout} className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50">
            <LogOut size={18} aria-hidden="true" /> Đăng xuất
          </button>
        </div>
      </aside>
    </>
  );
}
