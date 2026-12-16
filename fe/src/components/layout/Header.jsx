import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  Headphones,
  Heart,
  LayoutGrid,
  Leaf,
  LogOut,
  MapPin,
  Menu,
  Package,
  PhoneCall,
  Search,
  ShoppingBag,
  Sparkles,
  Truck,
  User,
  X,
} from 'lucide-react';
import { HOTLINE, HOTLINE_TEL } from '../../constants/contact';
import { useAuth } from '../../hooks/useAuth';
import { useCart } from '../../hooks/useCart';
import { useCategories } from '../../hooks/useCategories';
import { FREE_SHIPPING_TEXT } from '../../constants/shipping';

const NAV_LINKS = [
  { label: 'Trang chủ', to: '/' },
  { label: 'Sản phẩm', to: '/products' },
  { label: 'Danh mục', to: '/categories' },
  { label: 'Voucher', to: '/vouchers' },
  { label: 'Về chúng tôi', to: '/about' },
  { label: 'Liên hệ', to: '/contact' },
];

const ACCOUNT_LINKS = [
  { label: 'Hồ sơ tài khoản', to: '/profile', icon: User },
  { label: 'Đơn hàng của tôi', to: '/orders', icon: Package },
  { label: 'Sổ địa chỉ', to: '/addresses', icon: MapPin },
  { label: 'Wishlist', to: '/wishlist', icon: Heart },
];

export function Logo({ className = '' }) {
  return (
    <Link to="/" className={`flex shrink-0 items-center gap-2 ${className}`} aria-label="Fresh - Trang chủ">
      <span className="grid h-10 w-10 place-items-center rounded-full bg-brand-500 text-white">
        <Leaf size={20} strokeWidth={2.2} />
      </span>
      <span className="leading-none">
        <span className="font-display text-2xl font-bold text-ink">
          Fresh<span className="text-brand-500">.</span>
        </span>
        <span className="block text-[10px] font-semibold uppercase tracking-wider text-ink-muted">Trái cây tươi sạch</span>
      </span>
    </Link>
  );
}

export default function Header() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout, isAdmin, sessionError } = useAuth();
  // Còn phiên nhưng chưa tải được tài khoản: vẫn vào trang cần đăng nhập (ở đó có nút Thử lại), không bắt đăng nhập lại.
  const hasSession = Boolean(user || sessionError);
  const { items } = useCart();
  const categories = useCategories();

  const [query, setQuery] = useState('');
  const [searchCategory, setSearchCategory] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const categoryRef = useRef(null);
  const userRef = useRef(null);

  const cartCount = items?.reduce((sum, item) => sum + (Number(item.quantity) || 1), 0) || 0;

  useEffect(() => {
    setDrawerOpen(false);
    setCategoryOpen(false);
    setUserOpen(false);
  }, [location.pathname, location.search]);

  // Đóng dropdown khi bấm ra ngoài
  useEffect(() => {
    const onClick = (event) => {
      if (categoryRef.current && !categoryRef.current.contains(event.target)) setCategoryOpen(false);
      if (userRef.current && !userRef.current.contains(event.target)) setUserOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const handleSearch = (event) => {
    event.preventDefault();
    const next = new URLSearchParams();
    if (query.trim()) next.set('search', query.trim());
    if (searchCategory) next.set('category', searchCategory);
    const qs = next.toString();
    navigate(qs ? `/products?${qs}` : '/products');
  };

  // Chờ đăng xuất xong (user = null) rồi mới sang /login: chuyển sớm thì trang đăng nhập còn thấy user và đẩy về trang chủ.
  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const iconLink = 'relative grid h-10 w-10 place-items-center rounded-full text-ink hover:bg-brand-50 hover:text-brand-600';

  return (
    <header className="sticky top-0 z-40 w-full bg-white shadow-subtle">
      {/* Tầng 1: thanh thông tin */}
      <div className="hidden bg-brand-600 text-white md:block">
        <div className="mx-auto flex h-9 max-w-7xl items-center justify-between px-4 text-xs sm:px-6 lg:px-8">
          <span className="flex items-center gap-1.5">
            <Truck size={14} aria-hidden="true" /> {FREE_SHIPPING_TEXT}
          </span>
          <div className="flex items-center gap-4">
            <a href={HOTLINE_TEL} className="flex items-center gap-1.5 hover:underline">
              <PhoneCall size={13} aria-hidden="true" /> Hotline: <strong>{HOTLINE}</strong>
            </a>
            {isAdmin && (
              <Link to="/admin" className="font-bold hover:underline">
                Trang quản trị
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Tầng 2: logo + menu + hỗ trợ */}
      <div className="border-b border-surface-border">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:h-20 lg:px-8">
          <Logo />

          <nav className="hidden items-center gap-7 lg:flex" aria-label="Menu chính">
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                className={({ isActive }) =>
                  `text-[13px] font-bold uppercase tracking-wide transition-colors ${
                    isActive ? 'text-brand-600' : 'text-ink hover:text-brand-600'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>

          <a href={HOTLINE_TEL} className="hidden items-center gap-2.5 xl:flex">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-brand-50 text-brand-500">
              <Headphones size={20} aria-hidden="true" />
            </span>
            <span className="leading-tight">
              <span className="block text-[11px] text-ink-muted">Hỗ trợ 8:00 – 21:00</span>
              <span className="block text-sm font-bold text-ink">{HOTLINE}</span>
            </span>
          </a>

          {/* Mobile: icon + nút menu */}
          <div className="flex items-center gap-1 lg:hidden">
            {!isAdmin && (
              <Link to={hasSession ? '/cart' : '/login'} className={iconLink} aria-label={`Giỏ hàng (${cartCount} sản phẩm)`}>
                <ShoppingBag size={20} />
                {cartCount > 0 && <span className="cart-badge">{cartCount > 99 ? '99+' : cartCount}</span>}
              </Link>
            )}
            <button type="button" onClick={() => setDrawerOpen(true)} className={iconLink} aria-label="Mở menu">
              <Menu size={22} />
            </button>
          </div>
        </div>
      </div>

      {/* Tầng 3: danh mục + tìm kiếm + tài khoản */}
      <div className="border-b border-surface-border">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2.5 sm:px-6 lg:gap-6 lg:px-8">
          <div ref={categoryRef} className="relative hidden lg:block">
            <button
              type="button"
              onClick={() => setCategoryOpen((open) => !open)}
              aria-expanded={categoryOpen}
              className="flex h-11 w-64 items-center gap-2.5 rounded-md bg-brand-500 px-4 text-sm font-bold text-white hover:bg-brand-600"
            >
              <LayoutGrid size={18} aria-hidden="true" />
              <span className="flex-1 text-left">Danh mục sản phẩm</span>
              <ChevronDown size={16} className={`transition-transform ${categoryOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>
            {categoryOpen && (
              <ul className="absolute left-0 top-12 z-50 w-64 rounded-md border border-surface-border bg-white py-1.5 shadow-elevated">
                {categories.map((cat) => (
                  <li key={cat._id}>
                    <Link to={`/products?category=${cat.slug}`} className="block px-4 py-2 text-sm text-ink hover:bg-brand-50 hover:text-brand-600">
                      {cat.name}
                    </Link>
                  </li>
                ))}
                <li className="mt-1 border-t border-surface-border">
                  <Link to="/categories" className="block px-4 py-2 text-sm font-bold text-brand-600 hover:bg-brand-50">
                    Xem tất cả danh mục
                  </Link>
                </li>
              </ul>
            )}
          </div>

          <form onSubmit={handleSearch} role="search" className="flex h-11 flex-1 items-stretch overflow-hidden rounded-md border border-surface-border bg-white focus-within:border-brand-400">
            <select
              value={searchCategory}
              onChange={(event) => setSearchCategory(event.target.value)}
              aria-label="Tìm trong danh mục"
              className="hidden max-w-[11rem] border-0 border-r border-surface-border bg-surface-subtle px-3 text-xs font-semibold text-ink outline-none sm:block"
            >
              <option value="">Tất cả danh mục</option>
              {categories.map((cat) => (
                <option key={cat._id} value={cat.slug}>
                  {cat.name}
                </option>
              ))}
            </select>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Tìm táo, xoài, cam, dâu tây..."
              aria-label="Tìm kiếm sản phẩm"
              className="min-w-0 flex-1 border-0 bg-transparent px-3 text-sm text-ink outline-none placeholder:text-ink-light"
            />
            <button type="submit" className="grid w-12 shrink-0 place-items-center bg-brand-500 text-white hover:bg-brand-600" aria-label="Tìm kiếm">
              <Search size={18} />
            </button>
          </form>

          <div className="hidden items-center gap-1 lg:flex">
            {user ? (
              <div ref={userRef} className="relative">
                <button type="button" onClick={() => setUserOpen((open) => !open)} aria-expanded={userOpen} className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-brand-50">
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-50 text-sm font-bold text-brand-700">
                    {(user.fullName || 'U')[0].toUpperCase()}
                  </span>
                  <span className="max-w-[120px] text-left leading-tight">
                    <span className="block text-[11px] text-ink-muted">Xin chào</span>
                    <span className="block truncate text-sm font-bold text-ink">{user.fullName || 'Tài khoản'}</span>
                  </span>
                </button>
                {userOpen && (
                  <div className="absolute right-0 top-14 z-50 w-56 rounded-md border border-surface-border bg-white p-1.5 shadow-elevated">
                    {isAdmin ? (
                      <Link to="/admin" className="flex items-center gap-2.5 rounded px-3 py-2 text-sm font-bold text-brand-700 hover:bg-brand-50">
                        <Sparkles size={16} /> Trang quản trị
                      </Link>
                    ) : (
                      ACCOUNT_LINKS.map(({ label, to, icon: Icon }) => (
                        <Link key={to} to={to} className="flex items-center gap-2.5 rounded px-3 py-2 text-sm text-ink hover:bg-brand-50 hover:text-brand-600">
                          <Icon size={16} /> {label}
                        </Link>
                      ))
                    )}
                    <button type="button" onClick={handleLogout} className="mt-1 flex w-full items-center gap-2.5 rounded border-t border-surface-border px-3 py-2 text-sm text-red-600 hover:bg-red-50">
                      <LogOut size={16} /> Đăng xuất
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link to="/login" className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-brand-50">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-50 text-brand-600">
                  <User size={18} />
                </span>
                <span className="leading-tight">
                  <span className="block text-[11px] text-ink-muted">Tài khoản</span>
                  <span className="block text-sm font-bold text-ink">Đăng nhập</span>
                </span>
              </Link>
            )}
            {!isAdmin && (
              <>
                <Link to={hasSession ? '/wishlist' : '/login'} className={iconLink} aria-label="Wishlist" title="Wishlist">
                  <Heart size={20} />
                </Link>
                <Link to={hasSession ? '/cart' : '/login'} className={iconLink} aria-label={`Giỏ hàng (${cartCount} sản phẩm)`} title="Giỏ hàng">
                  <ShoppingBag size={20} />
                  {cartCount > 0 && <span className="cart-badge">{cartCount > 99 ? '99+' : cartCount}</span>}
                </Link>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Drawer mobile: menu, danh mục, tài khoản */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" className="absolute inset-0 bg-ink/40" onClick={() => setDrawerOpen(false)} aria-label="Đóng menu" />
          <div className="absolute inset-y-0 left-0 flex w-80 max-w-[85%] flex-col overflow-y-auto bg-white shadow-elevated">
            <div className="flex items-center justify-between border-b border-surface-border p-4">
              <Logo />
              <button type="button" onClick={() => setDrawerOpen(false)} className={iconLink} aria-label="Đóng menu">
                <X size={22} />
              </button>
            </div>
            <nav className="border-b border-surface-border p-2" aria-label="Menu chính">
              {NAV_LINKS.map((link) => (
                <Link key={link.to} to={link.to} className="block rounded px-3 py-2.5 text-sm font-bold uppercase text-ink hover:bg-brand-50">
                  {link.label}
                </Link>
              ))}
            </nav>
            <div className="border-b border-surface-border p-2">
              <p className="px-3 py-2 text-xs font-bold uppercase tracking-wide text-ink-muted">Danh mục sản phẩm</p>
              {categories.map((cat) => (
                <Link key={cat._id} to={`/products?category=${cat.slug}`} className="block rounded px-3 py-2 text-sm text-ink hover:bg-brand-50">
                  {cat.name}
                </Link>
              ))}
            </div>
            <div className="p-2">
              {user ? (
                <>
                  {isAdmin ? (
                    <Link to="/admin" className="flex items-center gap-2.5 rounded px-3 py-2.5 text-sm font-bold text-brand-700 hover:bg-brand-50">
                      <Sparkles size={16} /> Trang quản trị
                    </Link>
                  ) : (
                    ACCOUNT_LINKS.map(({ label, to, icon: Icon }) => (
                      <Link key={to} to={to} className="flex items-center gap-2.5 rounded px-3 py-2.5 text-sm text-ink hover:bg-brand-50">
                        <Icon size={16} /> {label}
                      </Link>
                    ))
                  )}
                  <button type="button" onClick={handleLogout} className="flex w-full items-center gap-2.5 rounded px-3 py-2.5 text-sm text-red-600 hover:bg-red-50">
                    <LogOut size={16} /> Đăng xuất
                  </button>
                </>
              ) : (
                <div className="flex gap-2 p-2">
                  <Link to="/login" className="btn-secondary flex-1 text-center text-xs">
                    Đăng nhập
                  </Link>
                  <Link to="/register" className="btn-primary flex-1 text-center text-xs">
                    Đăng ký
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
