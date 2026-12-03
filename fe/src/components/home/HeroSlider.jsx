import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import ProductImage from '../common/ProductImage';
import { formatCurrency } from '../../utils/formatCurrency';

// Banner trượt: mỗi slide là một sản phẩm nổi bật với giá thật.
export default function HeroSlider({ products }) {
  const [index, setIndex] = useState(0);
  const count = products.length;

  useEffect(() => {
    if (count < 2) return undefined;
    const timer = setInterval(() => setIndex((i) => (i + 1) % count), 6000);
    return () => clearInterval(timer);
  }, [count]);

  if (!count) {
    return (
      <div className="flex h-full min-h-[300px] items-center rounded-lg bg-brand-50 p-8 lg:p-12">
        <div>
          <p className="font-script text-2xl text-brand-600">Tươi ngon mỗi ngày</p>
          <h1 className="mt-2 font-display text-3xl font-bold text-ink sm:text-4xl">Trái cây tươi sạch giao tận nhà</h1>
          <Link to="/products" className="btn-primary mt-6">
            Mua ngay <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    );
  }

  const product = products[index % count];
  const link = `/products/${product.slug || product._id}`;

  return (
    <div className="relative h-full overflow-hidden rounded-lg bg-gradient-to-r from-brand-50 via-brand-50 to-brand-100">
      <div className="grid h-full min-h-[300px] items-center gap-4 p-6 sm:grid-cols-[1.1fr_1fr] sm:p-10 lg:min-h-[400px] lg:p-12">
        <div className="relative z-10">
          <p className="font-script text-2xl text-brand-600 sm:text-3xl">Tươi ngon mỗi ngày</p>
          <h1 className="mt-2 font-display text-3xl font-bold leading-tight text-ink sm:text-4xl lg:text-5xl">{product.name}</h1>
          {product.description && <p className="mt-3 line-clamp-2 max-w-md text-sm text-ink-muted">{product.description}</p>}
          <Link to={link} className="btn-primary mt-6">
            Mua ngay <ArrowRight size={16} />
          </Link>
        </div>
        <div className="relative mx-auto aspect-square w-56 sm:w-full sm:max-w-sm">
          <ProductImage src={product.images?.[0]} alt={product.name} eager className="h-full w-full" imgClassName="drop-shadow-xl" />
          <span className="absolute right-0 top-2 grid h-24 w-24 place-items-center rounded-full bg-sale text-center text-white shadow-card">
            <span className="leading-tight">
              <span className="block text-[11px]">Chỉ từ</span>
              <span className="block text-sm font-bold">{formatCurrency(product.price)}</span>
              {product.unit && <span className="block text-[10px]">/{product.unit}</span>}
            </span>
          </span>
        </div>
      </div>
      {count > 1 && (
        <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-2">
          {products.map((item, i) => (
            <button
              key={item._id}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Xem ${item.name}`}
              aria-current={i === index}
              className={`h-2.5 rounded-full transition-all ${i === index ? 'w-7 bg-brand-500' : 'w-2.5 bg-brand-200 hover:bg-brand-300'}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
