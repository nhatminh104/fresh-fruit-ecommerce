import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Headphones, Heart, Minus, Plus, RotateCcw, ShoppingCart, Truck, Wallet } from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';
import Loading from '../../components/common/Loading';
import ErrorMessage from '../../components/common/ErrorMessage';
import ReviewForm from '../../components/product/ReviewForm';
import Button from '../../components/common/Button';
import ScrollRow from '../../components/common/ScrollRow';
import ProductImage from '../../components/common/ProductImage';
import ProductCard from '../../components/product/ProductCard';
import { discountPercent } from '../../utils/discount';
import RatingStars from '../../components/product/RatingStars';
import { getProduct, getProducts } from '../../services/productService';
import { createReview, getReviews } from '../../services/reviewService';
import { addWishlistItem, removeWishlistItem } from '../../services/wishlistService';
import { useWishlistIds } from '../../hooks/useWishlistIds';
import { CUSTOMER_ONLY_MESSAGE } from '../../constants/messages';
import { formatCurrency } from '../../utils/formatCurrency';
import { getErrorMessage } from '../../utils/errorMessage';
import { useCart } from '../../hooks/useCart';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../contexts/ToastContext';
import { FREE_SHIPPING_MIN } from '../../constants/shipping';
import { maxQuantityFor } from '../../constants/businessRules';
import { HOTLINE } from '../../constants/contact';

const SERVICES = [
  { icon: Truck, title: 'Miễn phí giao hàng', text: `Đơn từ ${FREE_SHIPPING_MIN}` },
  { icon: RotateCcw, title: 'Đổi trả 24h', text: 'Nếu hư hỏng, sai đơn' },
  { icon: Wallet, title: 'COD & thanh toán online', text: 'Trả khi nhận hàng' },
  { icon: Headphones, title: `Hotline ${HOTLINE}`, text: '8:00 – 21:00' },
];

const EMPTY_REVIEWS = { items: [], page: 0, totalPages: 0, total: 0, loading: false, error: '' };
const REVIEWS_PER_PAGE = 10;

// Một trang đánh giá của sản phẩm; lỗi trả về trong kết quả (không ném) để trang sản phẩm vẫn hiển thị.
async function fetchReviewPage(productId, page) {
  try {
    const { data } = await getReviews(productId, { page, limit: REVIEWS_PER_PAGE });
    const { items = [], pagination = {} } = data.data || {};
    return { items, page: pagination.page || page, totalPages: pagination.totalPages || 0, total: pagination.total || 0, loading: false, error: '' };
  } catch (err) {
    return { ...EMPTY_REVIEWS, error: getErrorMessage(err, 'Không thể tải đánh giá.') };
  }
}

export default function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addItem, loading: cartLoading } = useCart();
  const { user, isCustomer, isAdmin } = useAuth();
  const toast = useToast();
  const wishlist = useWishlistIds();

  const [product, setProduct] = useState(null);
  const [selectedImage, setSelectedImage] = useState('');
  // Đánh giá theo trang: items đã tải (trang 1..page), total = tổng đánh giá đang hiển thị của sản phẩm.
  const [reviews, setReviews] = useState(EMPTY_REVIEWS);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [tab, setTab] = useState('description');
  const [reviewPending, setReviewPending] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // URL có thể là slug hoặc _id; mọi API khác (đánh giá, wishlist) dùng _id của sản phẩm.
  const isWished = product ? wishlist.has(product._id) : false;

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setQuantity(1);
    setTab('description');
    setReviewPending(false);

    setReviews({ ...EMPTY_REVIEWS, loading: true });

    getProduct(id)
      .then((prodRes) => {
        if (!active) return;
        const prodData = prodRes.data.data;
        setProduct(prodData);
        setSelectedImage(prodData.images?.[0] || '');
        // Đánh giá tải riêng: lỗi tải đánh giá chỉ báo trong tab Đánh giá, không làm hỏng cả trang sản phẩm.
        fetchReviewPage(prodData._id, 1).then((next) => {
          if (active) setReviews(next);
        });
        if (prodData.category) {
          getProducts({ category: prodData.category.slug || prodData.category._id, limit: 10 })
            .then(({ data }) => {
              if (active) setRelatedProducts((data.data?.items || []).filter((p) => p._id !== prodData._id));
            })
            .catch(() => {});
        }
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || 'Không thể tải thông tin sản phẩm.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const loadMoreReviews = async () => {
    setReviews((current) => ({ ...current, loading: true }));
    const next = await fetchReviewPage(product._id, reviews.page + 1);
    setReviews((current) => (next.error ? { ...current, loading: false, error: next.error } : { ...next, items: [...current.items, ...next.items] }));
  };

  const handleAddToCart = async () => {
    if (!product || !product.stock) return;
    if (!user) {
      navigate('/login');
      return;
    }
    try {
      const res = await addItem({ ...product, id: product._id, quantity });
      if (res?.requiresAuth) navigate('/login');
    } catch {
      // CartContext đã báo lỗi bằng toast
    }
  };

  const handleToggleWishlist = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    if (!isCustomer) {
      toast.info(CUSTOMER_ONLY_MESSAGE);
      return;
    }
    try {
      if (isWished) {
        await removeWishlistItem(product._id);
        wishlist.setWished(product._id, false);
        toast.info('Đã xóa khỏi danh sách yêu thích');
      } else {
        await addWishlistItem(product._id);
        wishlist.setWished(product._id, true);
        toast.success('Đã thêm vào danh sách yêu thích');
      }
    } catch {
      toast.error('Không thể cập nhật danh sách yêu thích');
    }
  };

  const submitReview = async ({ rating, comment }) => {
    if (!user) {
      navigate('/login');
      return;
    }
    if (!isCustomer) throw new Error(CUSTOMER_ONLY_MESSAGE);
    await createReview({ product: product._id, rating, comment });
    setReviewPending(true);
    // Đánh giá hiển thị ngay: tải lại trang đầu để khách thấy đánh giá của mình.
    fetchReviewPage(product._id, 1).then(setReviews);
    toast.success('Đã gửi đánh giá. Cảm ơn bạn!');
  };


  if (loading) {
    return (
      <>
        <PageHeader title="Chi tiết sản phẩm" crumbs={[{ label: 'Sản phẩm', to: '/products' }, { label: 'Đang tải' }]} />
        <Loading message="Đang tải chi tiết trái cây..." minHeight="min-h-96" />
      </>
    );
  }

  if (error || !product) {
    return (
      <>
        <PageHeader title="Chi tiết sản phẩm" crumbs={[{ label: 'Sản phẩm', to: '/products' }, { label: 'Không tìm thấy' }]} />
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <ErrorMessage message={error || 'Không tìm thấy sản phẩm.'} />
          <Link to="/products" className="btn-secondary mt-6">
            <ArrowLeft size={16} /> Quay lại danh sách
          </Link>
        </div>
      </>
    );
  }

  const isOutOfStock = product.stock <= 0;
  const images = product.images?.length ? product.images : [];
  const percent = discountPercent(product);
  const crumbs = [
    { label: 'Sản phẩm', to: '/products' },
    ...(product.category?.name ? [{ label: product.category.name, to: `/products?category=${product.category.slug}` }] : []),
    { label: product.name },
  ];

  return (
    <>
      <PageHeader title={product.name} crumbs={crumbs} />

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
          {/* Ảnh */}
          <div>
            <div className="relative aspect-square overflow-hidden rounded-lg border border-surface-border bg-surface-subtle">
              <ProductImage key={selectedImage} src={selectedImage || images[0]} alt={product.name} eager className="h-full w-full" imgClassName="p-6" />
              {percent && <span className="absolute left-3 top-3 rounded-sm bg-sale px-2.5 py-1 text-sm font-bold text-white">−{percent}%</span>}
            </div>
            {images.length > 1 && (
              <div className="mt-3 flex gap-3 overflow-x-auto pb-1">
                {images.map((img, idx) => (
                  <button
                    type="button"
                    key={img}
                    onClick={() => setSelectedImage(img)}
                    aria-label={`Ảnh ${idx + 1}`}
                    aria-pressed={selectedImage === img}
                    className={`h-20 w-20 shrink-0 overflow-hidden rounded-md border-2 bg-surface-subtle ${selectedImage === img ? 'border-brand-500' : 'border-surface-border hover:border-brand-300'}`}
                  >
                    <ProductImage src={img} alt="" className="h-full w-full" imgClassName="p-1" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Thông tin */}
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <RatingStars rating={product.rating} size={16} showCount={false} />
              {product.rating?.count > 0 && (
                <button type="button" onClick={() => setTab('reviews')} className="text-sm text-ink-muted hover:text-brand-600">
                  {product.rating.average}/5 · {product.rating.count} đánh giá
                </button>
              )}
              {product.soldCount > 0 && <span className="text-sm text-ink-muted">· Đã bán {product.soldCount}</span>}
            </div>

            <h2 className="mt-2 font-display text-2xl font-bold text-ink sm:text-3xl">{product.name}</h2>

            <div className="mt-4 flex flex-wrap items-baseline gap-3 border-y border-surface-border py-4">
              <span className="font-display text-3xl font-bold text-brand-600">{formatCurrency(product.price)}</span>
              {product.unit && <span className="text-sm text-ink-muted">/ {product.unit}</span>}
              {percent && (
                <>
                  <span className="text-base text-ink-light line-through">{formatCurrency(product.originalPrice)}</span>
                  <span className="rounded-sm bg-sale-light px-2 py-0.5 text-xs font-bold text-sale">Tiết kiệm {formatCurrency(product.originalPrice - product.price)}</span>
                </>
              )}
            </div>

            {product.description && <p className="mt-4 line-clamp-4 text-sm leading-relaxed text-ink-muted">{product.description}</p>}

            <dl className="mt-4 grid grid-cols-[7rem_1fr] gap-y-2 text-sm">
              {product.category?.name && (
                <>
                  <dt className="text-ink-muted">Danh mục</dt>
                  <dd>
                    <Link to={`/products?category=${product.category.slug}`} className="font-semibold text-brand-600 hover:underline">
                      {product.category.name}
                    </Link>
                  </dd>
                </>
              )}
              {product.origin && (
                <>
                  <dt className="text-ink-muted">Xuất xứ</dt>
                  <dd className="font-semibold text-ink">{product.origin}</dd>
                </>
              )}
              <dt className="text-ink-muted">Tình trạng</dt>
              <dd className={`font-semibold ${isOutOfStock ? 'text-red-600' : 'text-brand-600'}`}>
                {isOutOfStock ? 'Tạm hết hàng' : `Còn ${product.stock} ${product.unit || ''}`}
              </dd>
            </dl>

            {!isAdmin && (
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <div className="flex h-12 items-center rounded-md border border-surface-border">
                  <button
                    type="button"
                    disabled={quantity <= 1 || isOutOfStock}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="grid h-full w-11 place-items-center text-ink hover:text-brand-600 disabled:opacity-40"
                    aria-label="Giảm số lượng"
                  >
                    <Minus size={16} />
                  </button>
                  <span className="w-10 text-center text-sm font-bold text-ink" aria-live="polite">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    disabled={quantity >= maxQuantityFor(product.stock) || isOutOfStock}
                    onClick={() => setQuantity((q) => Math.min(maxQuantityFor(product.stock), q + 1))}
                    className="grid h-full w-11 place-items-center text-ink hover:text-brand-600 disabled:opacity-40"
                    aria-label="Tăng số lượng"
                  >
                    <Plus size={16} />
                  </button>
                </div>
                <Button onClick={handleAddToCart} disabled={isOutOfStock || cartLoading} loading={cartLoading} size="lg" className="h-12 min-w-[200px] flex-1">
                  <ShoppingCart size={18} />
                  <span>{isOutOfStock ? 'Tạm hết hàng' : 'Thêm vào giỏ hàng'}</span>
                </Button>
                <button
                  type="button"
                  onClick={handleToggleWishlist}
                  aria-pressed={isWished}
                  aria-label={isWished ? 'Xóa khỏi yêu thích' : 'Thêm vào yêu thích'}
                  className={`grid h-12 w-12 place-items-center rounded-md border border-surface-border hover:border-red-300 ${isWished ? 'text-red-500' : 'text-ink-muted hover:text-red-500'}`}
                >
                  <Heart size={20} className={isWished ? 'fill-red-500' : ''} />
                </button>
              </div>
            )}

            <ul className="mt-6 grid grid-cols-2 gap-3">
              {SERVICES.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex items-center gap-3 rounded-md border border-surface-border p-3">
                  <Icon size={22} className="shrink-0 text-brand-500" aria-hidden="true" />
                  <span className="min-w-0 leading-tight">
                    <span className="block text-xs font-bold text-ink">{title}</span>
                    <span className="block text-[11px] text-ink-muted">{text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Tabs Mô tả / Đánh giá */}
        <section className="mt-12">
          <div className="flex gap-1 border-b border-surface-border" role="tablist">
            {[
              { key: 'description', label: 'Mô tả' },
              { key: 'reviews', label: `Đánh giá (${reviews.total})` },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={tab === item.key}
                onClick={() => setTab(item.key)}
                className={`-mb-px rounded-t-md border px-5 py-2.5 text-sm font-bold ${
                  tab === item.key ? 'border-surface-border border-b-white bg-white text-brand-600' : 'border-transparent text-ink-muted hover:text-brand-600'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {tab === 'description' ? (
            <div className="rounded-b-lg border border-t-0 border-surface-border p-6 text-sm leading-relaxed text-ink-muted" role="tabpanel">
              <p className="whitespace-pre-line">{product.description || 'Chưa có mô tả cho sản phẩm này.'}</p>
              <dl className="mt-5 grid max-w-md grid-cols-[8rem_1fr] gap-y-2 border-t border-surface-border pt-4">
                {product.origin && (
                  <>
                    <dt>Xuất xứ</dt>
                    <dd className="font-semibold text-ink">{product.origin}</dd>
                  </>
                )}
                {product.unit && (
                  <>
                    <dt>Đơn vị bán</dt>
                    <dd className="font-semibold text-ink">{product.unit}</dd>
                  </>
                )}
              </dl>
            </div>
          ) : (
            <div className="grid gap-8 rounded-b-lg border border-t-0 border-surface-border p-6 lg:grid-cols-[1.4fr_1fr]" role="tabpanel">
              <div className="space-y-4">
                {reviews.error && <ErrorMessage message={reviews.error} />}
                {reviews.items.length > 0 ? (
                  reviews.items.map((rev) => (
                    <article key={rev._id} className="border-b border-surface-border pb-4 last:border-0">
                      <div className="flex items-center gap-3">
                        <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-50 text-sm font-bold text-brand-700">
                          {(rev.user?.fullName || 'K')[0].toUpperCase()}
                        </span>
                        <div>
                          <p className="text-sm font-bold text-ink">{rev.user?.fullName || 'Khách hàng'}</p>
                          <p className="text-[11px] text-ink-muted">{rev.createdAt ? new Date(rev.createdAt).toLocaleDateString('vi-VN') : ''}</p>
                        </div>
                        <RatingStars rating={{ average: rev.rating, count: 1 }} showCount={false} className="ml-auto" />
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-ink-muted">{rev.comment}</p>
                    </article>
                  ))
                ) : (
                  !reviews.error && !reviews.loading && (
                    <p className="rounded-md border border-dashed border-surface-border bg-surface-subtle p-6 text-center text-sm text-ink-muted">
                      Chưa có đánh giá nào cho sản phẩm này.
                    </p>
                  )
                )}
                {reviews.page < reviews.totalPages && (
                  <Button variant="secondary" size="sm" onClick={loadMoreReviews} loading={reviews.loading}>
                    Xem thêm đánh giá ({reviews.total - reviews.items.length})
                  </Button>
                )}
              </div>

              <div className="rounded-lg bg-surface-subtle p-5">
                <h3 className="font-display text-lg font-bold text-ink">Viết đánh giá</h3>
                <p className="mt-1 text-xs text-ink-muted">Dành cho khách đã nhận sản phẩm. Đánh giá hiển thị ngay sau khi gửi.</p>
                {reviewPending ? (
                  <div className="mt-4 rounded-md border border-brand-100 bg-brand-50 p-4 text-sm text-brand-700" role="status">
                    <strong className="block">Đã gửi đánh giá</strong>
                    Cảm ơn bạn! Đánh giá của bạn đã được hiển thị.
                  </div>
                ) : (
                  <div className="mt-4">
                    <ReviewForm onSubmit={submitReview} fallbackError="Chỉ khách hàng đã nhận sản phẩm mới có thể đánh giá." />
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        {relatedProducts.length > 0 && (
          <div className="mt-12">
            <ScrollRow
              title="Sản phẩm liên quan"
              link={product.category?.slug ? `/products?category=${product.category.slug}` : '/products'}
              linkLabel="Xem thêm"
              items={relatedProducts}
              itemClassName="w-[46%] sm:w-1/3 lg:w-1/5"
              renderItem={(item) => <ProductCard product={item} inWishlist={wishlist.has(item._id)} onWishlistChange={wishlist.setWished} />}
            />
          </div>
        )}
      </div>
    </>
  );
}
