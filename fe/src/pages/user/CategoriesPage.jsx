import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';
import Loading from '../../components/common/Loading';
import EmptyState from '../../components/common/EmptyState';
import ProductImage from '../../components/common/ProductImage';
import { getCategories } from '../../services/categoryService';

export default function CategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getCategories()
      .then(({ data }) => setCategories(data.data || []))
      .catch(() => setCategories([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <PageHeader title="Danh mục sản phẩm" crumbs={[{ label: 'Danh mục sản phẩm' }]} />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <p className="text-sm text-ink-muted">
          Tìm kiếm dễ dàng các loại trái cây nội địa và nhập khẩu theo từng nhóm sở thích.
        </p>

        {loading ? (
          <Loading message="Đang tải danh mục..." minHeight="min-h-80" />
        ) : categories.length > 0 ? (
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {categories.map((category) => (
              <li key={category._id}>
                <Link
                  to={`/products?category=${category.slug}`}
                  className="group flex h-full flex-col overflow-hidden rounded-lg border border-surface-border bg-white transition-all duration-200 hover:border-brand-300 hover:shadow-card"
                >
                  <div className="aspect-[4/3] overflow-hidden bg-surface-subtle">
                    <ProductImage
                      src={category.image}
                      alt={category.name}
                      fit="cover"
                      className="h-full w-full transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="flex flex-1 flex-col p-4">
                    <h2 className="font-display text-lg font-bold text-ink group-hover:text-brand-600">{category.name}</h2>
                    <p className="mt-1 line-clamp-2 flex-1 text-sm leading-relaxed text-ink-muted">
                      {category.description || 'Trái cây tươi ngon được tuyển chọn kỹ lưỡng mỗi ngày.'}
                    </p>
                    <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-brand-700">
                      Xem sản phẩm
                      <ArrowRight size={15} className="transition-transform group-hover:translate-x-1" aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="Chưa có danh mục nào" className="mt-6" />
        )}

      </div>
    </>
  );
}
