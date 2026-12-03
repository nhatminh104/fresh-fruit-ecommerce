import { Link } from 'react-router-dom';
import ProductImage from '../common/ProductImage';
import RatingStars from './RatingStars';
import { formatCurrency } from '../../utils/formatCurrency';
import { discountPercent } from '../../utils/discount';

// Danh sách sản phẩm thu nhỏ (ảnh trái, tên + giá phải) cho sidebar, ví dụ "Bán chạy".
export default function MiniProductList({ title, products }) {
  if (!products?.length) return null;
  return (
    <section className="rounded-lg border border-surface-border bg-white p-4">
      <h2 className="border-b border-surface-border pb-3 font-display text-lg font-bold text-ink">{title}</h2>
      <ul className="divide-y divide-surface-border">
        {products.map((product) => (
          <li key={product._id}>
            <Link to={`/products/${product.slug || product._id}`} className="group flex items-center gap-3 py-3">
              <ProductImage src={product.images?.[0]} alt="" className="h-16 w-16 shrink-0 rounded-md bg-surface-subtle" imgClassName="p-1" />
              <div className="min-w-0">
                <p className="line-clamp-2 text-sm font-semibold text-ink group-hover:text-brand-600">{product.name}</p>
                <RatingStars rating={product.rating} size={11} className="mt-0.5" />
                <p className="mt-0.5 text-sm font-bold text-brand-600">
                  {formatCurrency(product.price)}
                  {discountPercent(product) && <span className="ml-1.5 text-xs font-normal text-ink-light line-through">{formatCurrency(product.originalPrice)}</span>}
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
