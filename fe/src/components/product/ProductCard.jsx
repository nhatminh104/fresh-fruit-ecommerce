import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Heart, ShoppingCart } from 'lucide-react';
import { formatCurrency } from '../../utils/formatCurrency';
import { useCart } from '../../hooks/useCart';
import { useAuth } from '../../hooks/useAuth';
import { addWishlistItem, removeWishlistItem } from '../../services/wishlistService';
import { useToast } from '../../contexts/ToastContext';
import { CUSTOMER_ONLY_MESSAGE } from '../../constants/messages';
import ProductImage from '../common/ProductImage';
import RatingStars from './RatingStars';
import { discountPercent } from '../../utils/discount';

export default function ProductCard({ product, className = '', inWishlist = false, onWishlistChange }) {
  const navigate = useNavigate();
  const { addItem } = useCart();
  const { user, isCustomer, isAdmin } = useAuth();
  const toast = useToast();

  const [adding, setAdding] = useState(false);
  const [isWished, setIsWished] = useState(inWishlist);
  const [wishLoading, setWishLoading] = useState(false);
  useEffect(() => setIsWished(inWishlist), [inWishlist]);

  if (!product) return null;

  const productId = product._id || product.id;
  const link = `/products/${product.slug || productId}`;
  const image = product.images?.[0] || product.image;
  const isOutOfStock = product.stock !== undefined && product.stock <= 0;
  const percent = discountPercent(product);

  const handleAddToCart = async (event) => {
    event.preventDefault();
    if (isOutOfStock) return;
    if (!user) {
      navigate('/login');
      return;
    }
    setAdding(true);
    try {
      const res = await addItem({ ...product, id: productId, quantity: 1 });
      if (res?.requiresAuth) navigate('/login');
    } catch {
      // CartContext đã báo lỗi bằng toast
    } finally {
      setTimeout(() => setAdding(false), 700);
    }
  };

  const handleToggleWishlist = async (event) => {
    event.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }
    if (!isCustomer) {
      toast.info(CUSTOMER_ONLY_MESSAGE);
      return;
    }
    if (wishLoading) return;
    setWishLoading(true);
    try {
      if (isWished) {
        await removeWishlistItem(productId);
        setIsWished(false);
        toast.info('Đã xóa khỏi danh sách yêu thích');
        onWishlistChange?.(productId, false);
      } else {
        await addWishlistItem(productId);
        setIsWished(true);
        toast.success('Đã thêm vào danh sách yêu thích');
        onWishlistChange?.(productId, true);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Không thể cập nhật danh sách yêu thích');
    } finally {
      setWishLoading(false);
    }
  };

  return (
    <article className={`group relative flex h-full flex-col rounded-lg border border-surface-border bg-white p-3 transition-all duration-200 hover:border-brand-300 hover:shadow-card ${className}`}>
      <div className="relative">
        <Link to={link} className="block aspect-square overflow-hidden rounded-md bg-surface-subtle">
          <ProductImage src={image} alt={product.name} className="h-full w-full" imgClassName="p-2 transition-transform duration-500 group-hover:scale-105" />
        </Link>

        {percent && <span className="absolute left-0 top-0 rounded-sm bg-sale px-2 py-0.5 text-[11px] font-bold text-white">−{percent}%</span>}
        {isOutOfStock && (
          <span className="absolute bottom-2 left-2 rounded-sm bg-ink/80 px-2 py-0.5 text-[11px] font-bold text-white">Hết hàng</span>
        )}

        {!isAdmin && (
          <button
            type="button"
            onClick={handleToggleWishlist}
            disabled={wishLoading}
            aria-label={isWished ? 'Xóa khỏi yêu thích' : 'Thêm vào yêu thích'}
            aria-pressed={isWished}
            className={`absolute right-0 top-0 grid h-8 w-8 place-items-center rounded-full border border-surface-border bg-white transition-opacity hover:text-red-500 focus-visible:opacity-100 ${
              isWished ? 'text-red-500' : 'text-ink-muted lg:opacity-0 lg:group-hover:opacity-100'
            }`}
          >
            <Heart size={15} className={isWished ? 'fill-red-500' : ''} />
          </button>
        )}
      </div>

      <div className="mt-3 flex flex-1 flex-col">
        <RatingStars rating={product.rating} />
        <Link to={link} className="mt-1 block">
          <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-5 text-ink hover:text-brand-600" title={product.name}>
            {product.name}
          </h3>
        </Link>
        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <div className="min-w-0">
            <p className="text-base font-bold text-brand-600">
              {formatCurrency(product.price)}
              {product.unit && <span className="text-xs font-normal text-ink-muted"> /{product.unit}</span>}
            </p>
            {percent && <p className="text-xs text-ink-light line-through">{formatCurrency(product.originalPrice)}</p>}
          </div>
          {!isAdmin && (
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={adding || isOutOfStock}
              aria-label={`Thêm ${product.name} vào giỏ hàng`}
              title={isOutOfStock ? 'Hết hàng' : 'Thêm vào giỏ'}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-brand-500 text-white hover:bg-brand-600 disabled:cursor-not-allowed disabled:bg-surface-border disabled:text-ink-light"
            >
              {adding ? <Check size={17} strokeWidth={2.5} /> : <ShoppingCart size={17} />}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
