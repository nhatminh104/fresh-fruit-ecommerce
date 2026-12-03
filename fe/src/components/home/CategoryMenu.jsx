import { Link } from 'react-router-dom';
import { ChevronRight, LayoutGrid } from 'lucide-react';
import ProductImage from '../common/ProductImage';

// Menu danh mục cột trái (desktop) — ảnh thật của từng danh mục.
export default function CategoryMenu({ categories, title = 'Danh mục', className = '' }) {
  return (
    <nav aria-label="Danh mục sản phẩm" className={`overflow-hidden rounded-lg border border-surface-border bg-white ${className}`}>
      <p className="flex items-center gap-2 bg-brand-500 px-4 py-3 text-sm font-bold uppercase tracking-wide text-white">
        <LayoutGrid size={16} aria-hidden="true" /> {title}
      </p>
      <ul className="divide-y divide-surface-border">
        {categories.map((cat) => (
          <li key={cat._id}>
            <Link to={`/products?category=${cat.slug}`} className="group flex items-center gap-3 px-4 py-2.5 text-sm text-ink hover:bg-brand-50 hover:text-brand-600">
              <ProductImage src={cat.image} alt="" fit="cover" className="h-8 w-8 shrink-0 rounded-full border border-surface-border" />
              <span className="flex-1 truncate">{cat.name}</span>
              <ChevronRight size={14} className="text-ink-light group-hover:text-brand-500" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

// Mobile: hàng danh mục cuộn ngang dạng ảnh tròn.
export function CategoryChips({ categories }) {
  return (
    <div className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:hidden">
      {categories.map((cat) => (
        <Link key={cat._id} to={`/products?category=${cat.slug}`} className="flex w-16 shrink-0 flex-col items-center gap-1.5 text-center">
          <ProductImage src={cat.image} alt="" fit="cover" className="h-14 w-14 rounded-full border border-brand-100" />
          <span className="line-clamp-2 text-[11px] font-semibold leading-tight text-ink">{cat.name}</span>
        </Link>
      ))}
    </div>
  );
}
