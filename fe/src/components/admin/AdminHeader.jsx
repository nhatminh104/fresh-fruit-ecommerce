import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AlertTriangle, ChevronDown, ChevronRight, ClipboardList, KeyRound, LogOut, Menu, Store } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';

const TITLES = {
  '': 'Dashboard',
  orders: 'Đơn hàng',
  vouchers: 'Voucher',
  products: 'Sản phẩm',
  categories: 'Danh mục',
  inventory: 'Tồn kho',
  users: 'Người dùng',
  reviews: 'Đánh giá & Liên hệ',
  account: 'Tài khoản của tôi',
};

// Tiêu đề + breadcrumb suy ra từ URL: /admin/products/123/edit -> Sản phẩm › Chỉnh sửa
function useTitle() {
  const { pathname } = useLocation();
  const [, , section = '', id, action] = pathname.split('/');
  const title = TITLES[section] || 'Quản trị';
  const sub = id === 'new' ? 'Thêm mới' : action === 'edit' ? 'Chỉnh sửa' : id ? 'Chi tiết' : null;
  return { title, sub, section };
}

function CountButton({ to, icon: Icon, count, label, tone }) {
  return (
    <Link to={to} className={`relative grid h-10 w-10 place-items-center rounded-md ${tone}`} aria-label={`${label}: ${count}`} title={label}>
      <Icon size={18} aria-hidden="true" />
      {count > 0 && (
        <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full border-2 border-white bg-sale px-1 text-[10px] font-bold text-white">
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  );
}

export default function AdminHeader({ onMenuClick, onLogout, stats }) {
  const { user } = useAuth();
  const { title, sub, section } = useTitle();
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const close = (event) => menuRef.current && !menuRef.current.contains(event.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-surface-border bg-white/95 px-4 backdrop-blur sm:px-6">
      <button type="button" onClick={onMenuClick} className="grid h-10 w-10 place-items-center rounded-md border border-surface-border text-ink hover:bg-surface-subtle lg:hidden" aria-label="Mở menu">
        <Menu size={18} />
      </button>

      <div className="min-w-0 flex-1">
        <h1 className="truncate font-display text-lg font-bold text-ink sm:text-xl">{sub ? `${title} · ${sub}` : title}</h1>
        <nav aria-label="Đường dẫn" className="hidden sm:block">
          <ol className="flex items-center gap-1 text-xs text-ink-muted">
            <li>
              <Link to="/admin" className="hover:text-brand-600">
                Quản trị
              </Link>
            </li>
            {section && (
              <>
                <ChevronRight size={12} aria-hidden="true" />
                <li>{sub ? <Link to={`/admin/${section}`} className="hover:text-brand-600">{title}</Link> : <span className="font-semibold text-brand-700">{title}</span>}</li>
              </>
            )}
            {sub && (
              <>
                <ChevronRight size={12} aria-hidden="true" />
                <li className="font-semibold text-brand-700">{sub}</li>
              </>
            )}
          </ol>
        </nav>
      </div>

      <div className="flex items-center gap-2">
        <CountButton to="/admin/orders?status=pending" icon={ClipboardList} count={stats?.pendingOrders || 0} label="Đơn chờ xác nhận" tone="bg-brand-50 text-brand-700 hover:bg-brand-100" />
        <CountButton to="/admin/inventory" icon={AlertTriangle} count={stats?.lowStockCount || 0} label="Sản phẩm sắp hết hàng" tone="bg-accent-light text-ink hover:bg-accent/30" />

        <div ref={menuRef} className="relative ml-1 border-l border-surface-border pl-3">
          <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex items-center gap-2 rounded-md py-1 hover:opacity-80">
            <span className="hidden text-right leading-tight sm:block">
              <span className="block text-[11px] text-ink-muted">Xin chào,</span>
              <span className="block max-w-[9rem] truncate text-sm font-bold text-ink">{user?.fullName || 'Quản trị viên'}</span>
            </span>
            <span className="grid h-10 w-10 place-items-center rounded-full bg-brand-500 text-sm font-bold text-white">{(user?.fullName || 'A')[0].toUpperCase()}</span>
            <ChevronDown size={14} className="text-ink-muted" aria-hidden="true" />
          </button>
          {open && (
            <div className="absolute right-0 top-12 z-30 w-52 rounded-md border border-surface-border bg-white p-1.5 shadow-elevated">
              <p className="truncate border-b border-surface-border px-3 py-2 text-xs text-ink-muted">{user?.email}</p>
              <Link to="/" className="flex items-center gap-2.5 rounded px-3 py-2 text-sm text-ink hover:bg-brand-50">
                <Store size={16} /> Xem cửa hàng
              </Link>
              <Link to="/admin/account" onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded px-3 py-2 text-sm text-ink hover:bg-brand-50">
                <KeyRound size={16} /> Đổi mật khẩu
              </Link>
              <button type="button" onClick={onLogout} className="flex w-full items-center gap-2.5 rounded px-3 py-2 text-sm text-red-600 hover:bg-red-50">
                <LogOut size={16} /> Đăng xuất
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
