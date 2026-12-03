import { Link } from 'react-router-dom';
import { Home, ShoppingBasket } from 'lucide-react';
import PageHeader from '../components/layout/PageHeader';

export default function NotFound() {
  return (
    <>
      <PageHeader title="Không tìm thấy trang" crumbs={[{ label: 'Lỗi 404' }]} />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-lg rounded-lg border border-surface-border bg-white p-8 text-center shadow-subtle">
          <p className="font-display text-7xl font-bold leading-none text-brand-500 sm:text-8xl" aria-hidden="true">
            404
          </p>
          <h2 className="mt-4 font-display text-xl font-bold text-ink">Không tìm thấy trang</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">Trang bạn tìm không tồn tại hoặc đã được di chuyển.</p>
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
