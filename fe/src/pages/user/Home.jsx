import { useEffect, useMemo, useState } from 'react';
import ProductCard from '../../components/product/ProductCard';
import { discountPercent } from '../../utils/discount';
import MiniProductList from '../../components/product/MiniProductList';
import ScrollRow from '../../components/common/ScrollRow';
import SectionHeading from '../../components/common/SectionHeading';
import ServiceStrip from '../../components/common/ServiceStrip';
import ErrorMessage from '../../components/common/ErrorMessage';
import Loading from '../../components/common/Loading';
import CategoryMenu, { CategoryChips } from '../../components/home/CategoryMenu';
import HeroSlider from '../../components/home/HeroSlider';
import Testimonials from '../../components/home/Testimonials';
import { VoucherPromoTall, VoucherPromoWide } from '../../components/home/VoucherPromo';
import { useWishlistIds } from '../../hooks/useWishlistIds';
import { useCategories } from '../../hooks/useCategories';
import { getProducts } from '../../services/productService';
import { getVouchers } from '../../services/voucherService';
import { getLatestReviews } from '../../services/reviewService';

const COMBO_SLUG = 'combo-trai-cay';

export default function Home() {
  const wishlist = useWishlistIds();
  const categories = useCategories();
  const [products, setProducts] = useState([]);
  const [vouchers, setVouchers] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [productsError, setProductsError] = useState(false);
  const [tab, setTab] = useState('');

  useEffect(() => {
    let active = true;
    // Mỗi khối tải độc lập: một API lỗi không làm trống cả trang chủ.
    const value = (result, pick) => (result.status === 'fulfilled' ? pick(result.value.data.data) || [] : []);
    Promise.allSettled([getProducts({ limit: 50, sort: 'popular' }), getVouchers(), getLatestReviews(9)]).then(
      ([prodRes, voucherRes, reviewRes]) => {
        if (!active) return;
        setProducts(value(prodRes, (data) => data?.items));
        setVouchers(value(voucherRes, (data) => data));
        setReviews(value(reviewRes, (data) => data));
        setProductsError(prodRes.status === 'rejected');
        setLoading(false);
      }
    );
    return () => {
      active = false;
    };
  }, []);

  // Danh sách đã sắp theo lượt bán; các khối chỉ lọc lại từ đây.
  const sections = useMemo(() => {
    const featured = products.filter((p) => p.isFeatured);
    return {
      hero: (featured.length ? featured : products).slice(0, 4),
      onSale: products.filter((p) => discountPercent(p)),
      combos: products.filter((p) => p.category?.slug === COMBO_SLUG),
      bestSellers: products.slice(0, 3),
    };
  }, [products]);

  // Tab "theo danh mục": chỉ những danh mục đang có sản phẩm.
  const tabCategories = categories.filter((cat) => products.some((p) => p.category?._id === cat._id));
  const tabProducts = (tab ? products.filter((p) => p.category?._id === tab) : products).slice(0, 8);

  const card = (product) => (
    <ProductCard product={product} inWishlist={wishlist.has(product._id)} onWishlistChange={wishlist.setWished} />
  );
  const [voucherA, voucherB] = vouchers;

  return (
    <main className="bg-white">
      {/* Danh mục + banner trượt */}
      <section className="mx-auto max-w-7xl space-y-5 px-4 pt-5 sm:px-6 lg:px-8">
        <CategoryChips categories={categories} />
        <div className="grid gap-5 lg:grid-cols-[16rem_1fr]">
          <CategoryMenu categories={categories} className="hidden lg:block" />
          <HeroSlider products={sections.hero} />
        </div>
        <ServiceStrip />
      </section>

      {loading ? (
        <Loading message="Đang tải sản phẩm..." minHeight="min-h-96" />
      ) : productsError ? (
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <ErrorMessage message="Không thể tải sản phẩm. Vui lòng thử lại sau." />
        </div>
      ) : (
        <>
          {sections.onSale.length >= 2 && (
            <div className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:px-8">
              <ScrollRow title="Đang giảm giá" items={sections.onSale} renderItem={card} itemClassName="w-[46%] sm:w-1/3 lg:w-1/5" />
            </div>
          )}

          <div className="mx-auto grid max-w-7xl gap-8 px-4 pt-10 sm:px-6 lg:grid-cols-[16rem_1fr] lg:px-8">
            <aside className="order-2 space-y-6 lg:order-1">
              <VoucherPromoTall voucher={voucherA} image={sections.hero[0]?.images?.[0]} />
              <MiniProductList title="Bán chạy" products={sections.bestSellers} />
            </aside>

            <div className="order-1 min-w-0 space-y-10 lg:order-2">
              <ScrollRow title="Combo trái cây" link={`/products?category=${COMBO_SLUG}`} items={sections.combos} renderItem={card} />

              <VoucherPromoWide voucher={voucherB || voucherA} image={sections.combos[0]?.images?.[0] || sections.hero[1]?.images?.[0]} />

              <section>
                <SectionHeading title="Sản phẩm theo danh mục" link={tab ? `/products?category=${categories.find((c) => c._id === tab)?.slug}` : '/products'} />
                <div className="-mt-1 mb-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]" role="tablist" aria-label="Chọn danh mục">
                  {[{ _id: '', name: 'Tất cả' }, ...tabCategories].map((cat) => (
                    <button
                      key={cat._id || 'all'}
                      type="button"
                      role="tab"
                      aria-selected={tab === cat._id}
                      onClick={() => setTab(cat._id)}
                      className={`shrink-0 rounded-md px-4 py-2 text-xs font-bold transition-colors ${
                        tab === cat._id ? 'bg-brand-500 text-white' : 'bg-surface-subtle text-ink hover:bg-brand-50 hover:text-brand-600'
                      }`}
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                  {tabProducts.map((product) => (
                    <div key={product._id}>{card(product)}</div>
                  ))}
                </div>
              </section>
            </div>
          </div>

          {reviews.length > 0 && (
            <div className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8">
              <Testimonials reviews={reviews} />
            </div>
          )}
        </>
      )}
    </main>
  );
}
