import { Link } from 'react-router-dom';
import { Home, ShoppingBasket } from 'lucide-react';
import PageHeader from '../components/layout/PageHeader';

export default function Unauthorized() {
  return (
    <>
      <PageHeader title="Không có quyền truy cập" crumbs={[{ label: 'Truy cập bị từ chối' }]} />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-lg rounded-lg border border-surface-border bg-white p-8 text-center shadow-subtle">
          <p className="font-display text-7xl font-bold leading-none text-brand-500 sm:text-8xl" aria-hidden="true">
            403
          </p>
          <h2 className="mt-4 font-display text-xl font-bold text-ink">Truy cập bị từ chối</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">Tài khoản của bạn không được phép xem trang này.</p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Link to="/" className="btn-primary">
              <Home size={16} aria-hidden="true" /> Trang chủ
            </Link>
            <Link to="/products" className="btn-secondary">
              <ShoppingBasket size={16} aria-hidden="true" /> Sản phẩm
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
