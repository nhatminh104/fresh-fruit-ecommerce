import { useEffect, useState } from 'react';
import { Heart, Trash2 } from 'lucide-react';
import AccountLayout from '../../layouts/AccountLayout';
import Loading from '../../components/common/Loading';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import ProductCard from '../../components/product/ProductCard';
import { getWishlist, removeWishlistItem } from '../../services/wishlistService';
import { getErrorMessage } from '../../utils/errorMessage';
import { useToast } from '../../contexts/ToastContext';

export default function WishlistPage() {
  const toast = useToast();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getWishlist()
      .then(({ data }) => setProducts(data.data?.products || []))
      .catch((err) => setError(err.response?.data?.message || 'Không thể tải danh sách yêu thích.'))
      .finally(() => setLoading(false));
  }, []);

  const remove = async (id) => {
    try {
      await removeWishlistItem(id);
      setProducts((current) => current.filter((product) => product._id !== id));
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể xóa khỏi yêu thích.'));
    }
  };

  return (
    <AccountLayout
      title="Yêu thích"
      actions={
        !loading && !error && products.length > 0 && (
          <span className="text-sm text-ink-muted">{products.length} sản phẩm</span>
        )
      }
    >
      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorMessage message={error} />
      ) : products.length ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
          {products.map((product) => (
            <div key={product._id} className="flex flex-col">
              <ProductCard
                product={product}
                inWishlist
                className="flex-1"
                onWishlistChange={(id, wished) => {
                  if (!wished) setProducts((current) => current.filter((item) => item._id !== id));
                }}
              />
              <button
                type="button"
                className="mt-2 inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50 hover:text-red-700"
                onClick={() => remove(product._id)}
                aria-label={`Xóa ${product.name} khỏi yêu thích`}
              >
                <Trash2 size={14} aria-hidden="true" /> Xóa khỏi yêu thích
              </button>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Heart}
          title="Bạn chưa có sản phẩm yêu thích"
         
        />
      )}
    </AccountLayout>
  );
}
