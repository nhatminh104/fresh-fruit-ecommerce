import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, SlidersHorizontal, X } from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';
import Loading from '../../components/common/Loading';
import ErrorMessage from '../../components/common/ErrorMessage';
import EmptyState from '../../components/common/EmptyState';
import ProductCard from '../../components/product/ProductCard';
import MiniProductList from '../../components/product/MiniProductList';
import PriceFilter from '../../components/product/PriceFilter';
import { VoucherPromoTall } from '../../components/home/VoucherPromo';
import { useWishlistIds } from '../../hooks/useWishlistIds';
import { useCategories } from '../../hooks/useCategories';
import { getProducts } from '../../services/productService';
import { getVouchers } from '../../services/voucherService';
import { formatCurrency } from '../../utils/formatCurrency';

const LIMIT = 12;
const SORTS = [
  { value: 'newest', label: 'Mới nhất' },
  { value: 'popular', label: 'Bán chạy nhất' },
  { value: 'price_asc', label: 'Giá tăng dần' },
  { value: 'price_desc', label: 'Giá giảm dần' },
];

function CategoryList({ categories, active, onSelect }) {
  const item = (selected) =>
    `flex w-full items-center justify-between rounded px-3 py-2 text-left text-sm ${
      selected ? 'bg-brand-50 font-bold text-brand-700' : 'text-ink hover:bg-brand-50 hover:text-brand-600'
    }`;
  return (
    <section className="rounded-lg border border-surface-border bg-white p-4">
      <h2 className="border-b border-surface-border pb-3 font-display text-lg font-bold text-ink">Danh mục</h2>
      <ul className="mt-2 space-y-0.5">
        <li>
          <button type="button" onClick={() => onSelect('')} className={item(!active)} aria-pressed={!active}>
            Tất cả sản phẩm
          </button>
        </li>
        {categories.map((cat) => (
          <li key={cat._id}>
            <button type="button" onClick={() => onSelect(cat.slug)} className={item(active === cat.slug)} aria-pressed={active === cat.slug}>
              {cat.name}
              <ChevronRight size={14} className="text-ink-light" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Dãy số trang: luôn có trang đầu, cuối và hai bên trang hiện tại.
function pageNumbers(page, total) {
  const pages = new Set([1, total, page - 1, page, page + 1].filter((n) => n >= 1 && n <= total));
  return [...pages].sort((a, b) => a - b);
}

export default function ProductsPage() {
  const [params, setParams] = useSearchParams();
  const wishlist = useWishlistIds();
  const categories = useCategories();
  const [result, setResult] = useState({ items: [], pagination: {} });
  const [bestSellers, setBestSellers] = useState([]);
  const [voucher, setVoucher] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const search = params.get('search') || params.get('q') || '';
  const category = params.get('category') || '';
  const minPrice = params.get('minPrice') || '';
  const maxPrice = params.get('maxPrice') || '';
  const sort = params.get('sort') || 'newest';
  const page = Number(params.get('page') || 1);

  useEffect(() => {
    getProducts({ limit: 3, sort: 'popular' })
      .then(({ data }) => setBestSellers(data.data?.items || []))
      .catch(() => setBestSellers([]));
    getVouchers()
      .then(({ data }) => setVoucher(data.data?.[0] || null))
      .catch(() => setVoucher(null));
  }, []);

  useEffect(() => {
    // Bộ lọc đổi nhanh (bấm danh mục A rồi B): bỏ kết quả của request cũ về muộn để không hiện sản phẩm A dưới tiêu đề B.
    let active = true;
    setLoading(true);
    setError('');
    getProducts({ search, category, minPrice, maxPrice, sort, page, limit: LIMIT })
      .then(({ data }) => {
        if (active) setResult(data.data || { items: [], pagination: {} });
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || 'Không thể tải danh sách sản phẩm.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [search, category, minPrice, maxPrice, sort, page]);

  // Đổi bộ lọc thì quay về trang 1.
  const updateParams = (changes) => {
    setParams((current) => {
      const next = new URLSearchParams(current);
      Object.entries(changes).forEach(([key, value]) => {
        if (value) next.set(key, value);
        else next.delete(key);
      });
      if (changes.search !== undefined) next.delete('q');
      next.delete('page');
      return next;
    });
    setFiltersOpen(false);
  };

  const setPage = (value) => {
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.set('page', value);
      return next;
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const categoryName = categories.find((c) => c.slug === category)?.name;
  const title = categoryName || (search ? `Tìm kiếm: “${search}”` : 'Tất cả sản phẩm');
  const crumbs = categoryName ? [{ label: 'Sản phẩm', to: '/products' }, { label: categoryName }] : [{ label: 'Sản phẩm' }];

  const total = result.pagination?.total || 0;
  const totalPages = result.pagination?.totalPages || 1;
  const from = total ? (page - 1) * LIMIT + 1 : 0;
  const to = Math.min(page * LIMIT, total);

  const chips = [
    search && { key: 'search', label: `Từ khóa: ${search}`, clear: { search: '' } },
    categoryName && { key: 'category', label: categoryName, clear: { category: '' } },
    (minPrice || maxPrice) && {
      key: 'price',
      label: `Giá: ${minPrice ? formatCurrency(minPrice) : '0đ'} – ${maxPrice ? formatCurrency(maxPrice) : '∞'}`,
      clear: { minPrice: '', maxPrice: '' },
    },
  ].filter(Boolean);

  const filters = (
    <>
      <CategoryList categories={categories} active={category} onSelect={(slug) => updateParams({ category: slug })} />
      <PriceFilter minPrice={minPrice} maxPrice={maxPrice} onChange={updateParams} />
    </>
  );

  return (
    <>
      <PageHeader title={title} crumbs={crumbs} />
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[16rem_1fr] lg:px-8">
        <aside className="hidden space-y-6 lg:block">
          {filters}
          <MiniProductList title="Bán chạy" products={bestSellers} />
          <VoucherPromoTall voucher={voucher} />
        </aside>

        <div className="min-w-0">
          {/* Thanh công cụ: số lượng + sắp xếp */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-surface-border bg-surface-subtle px-4 py-3">
            <button type="button" onClick={() => setFiltersOpen((open) => !open)} aria-expanded={filtersOpen} className="btn-secondary px-3 py-1.5 text-xs lg:hidden">
              <SlidersHorizontal size={14} /> Bộ lọc
            </button>
            <p className="text-sm text-ink-muted">
              {loading ? 'Đang tải...' : total ? (
                <>
                  Hiển thị <strong className="text-ink">{from}–{to}</strong> trên <strong className="text-ink">{total}</strong> sản phẩm
                </>
              ) : (
                'Không có sản phẩm'
              )}
            </p>
            <label className="flex items-center gap-2 text-sm text-ink-muted">
              <span className="hidden sm:inline">Sắp xếp:</span>
              <select
                value={sort}
                onChange={(event) => updateParams({ sort: event.target.value === 'newest' ? '' : event.target.value })}
                className="h-9 rounded-md border border-surface-border bg-white px-2.5 text-sm text-ink outline-none focus:border-brand-400"
                aria-label="Sắp xếp"
              >
                {SORTS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {filtersOpen && <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:hidden">{filters}</div>}

          {chips.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {chips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => updateParams(chip.clear)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 hover:border-brand-400"
                  aria-label={`Bỏ lọc ${chip.label}`}
                >
                  {chip.label} <X size={12} aria-hidden="true" />
                </button>
              ))}
              <Link to="/products" className="text-xs font-semibold text-ink-muted hover:text-red-600">
                Xóa tất cả
              </Link>
            </div>
          )}

          {error && (
            <div className="mt-6">
              <ErrorMessage message={error} />
            </div>
          )}

          {loading ? (
            <Loading message="Đang tải danh sách trái cây..." minHeight="min-h-96" />
          ) : result.items.length > 0 ? (
            <>
              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {result.items.map((product) => (
                  <ProductCard key={product._id} product={product} inWishlist={wishlist.has(product._id)} onWishlistChange={wishlist.setWished} />
                ))}
              </div>

              {totalPages > 1 && (
                <nav className="mt-10 flex items-center justify-center gap-1.5" aria-label="Phân trang">
                  <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="grid h-9 w-9 place-items-center rounded-md border border-surface-border text-ink hover:border-brand-400 disabled:opacity-40" aria-label="Trang trước">
                    <ChevronLeft size={16} />
                  </button>
                  {pageNumbers(page, totalPages).map((n, i, list) => (
                    <span key={n} className="flex items-center gap-1.5">
                      {i > 0 && n - list[i - 1] > 1 && <span className="px-1 text-ink-light">…</span>}
                      <button
                        type="button"
                        onClick={() => setPage(n)}
                        aria-current={n === page ? 'page' : undefined}
                        className={`h-9 min-w-9 rounded-md px-2 text-sm font-bold ${n === page ? 'bg-brand-500 text-white' : 'border border-surface-border text-ink hover:border-brand-400'}`}
                      >
                        {n}
                      </button>
                    </span>
                  ))}
                  <button type="button" disabled={page >= totalPages} onClick={() => setPage(page + 1)} className="grid h-9 w-9 place-items-center rounded-md border border-surface-border text-ink hover:border-brand-400 disabled:opacity-40" aria-label="Trang sau">
                    <ChevronRight size={16} />
                  </button>
                </nav>
              )}
            </>
          ) : (
            !error && (
              <div className="mt-6">
                <EmptyState
                  title="Không tìm thấy sản phẩm phù hợp"
                  description="Hãy thử từ khóa khác hoặc bỏ bớt bộ lọc giá, danh mục."
                  action={
                    <Link to="/products" className="btn-primary text-xs">
                      Xem tất cả sản phẩm
                    </Link>
                  }
                />
              </div>
            )
          )}

          {/* Mobile: Bán chạy + ưu đãi nằm dưới danh sách */}
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:hidden">
            <MiniProductList title="Bán chạy" products={bestSellers} />
            <VoucherPromoTall voucher={voucher} />
          </div>
        </div>
      </div>
    </>
  );
}
