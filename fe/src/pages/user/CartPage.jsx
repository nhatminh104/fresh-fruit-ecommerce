import { Link } from 'react-router-dom';
import { ShoppingCart, Trash2 } from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';
import CartItem from '../../components/cart/CartItem';
import CartSummary from '../../components/cart/CartSummary';
import EmptyState from '../../components/common/EmptyState';
import Loading from '../../components/common/Loading';
import { useCart } from '../../hooks/useCart';

const CRUMBS = [{ label: 'Giỏ hàng' }];

export default function CartPage() {
  const { items, loading, removeItem, updateQuantity, clear } = useCart();

  if (loading && !items.length)
    return (
      <>
        <PageHeader title="Giỏ hàng" crumbs={CRUMBS} />
        <Loading />
      </>
    );

  return (
    <>
      <PageHeader title="Giỏ hàng" crumbs={CRUMBS} />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {items.length === 0 ? (
          <EmptyState
            icon={ShoppingCart}
            title="Giỏ hàng đang trống"
            description="Hãy chọn những loại quả tươi ngon cho đơn hàng của bạn."
            action={
              <Link className="btn-primary" to="/products">
                Xem sản phẩm
              </Link>
            }
          />
        ) : (
          <div className="grid items-start gap-6 lg:grid-cols-[1fr_22rem]">
            <section className="rounded-lg border border-surface-border bg-white p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3 border-b border-surface-border pb-3">
                <h2 className="font-display text-lg font-bold text-ink">
                  Sản phẩm trong giỏ <span className="text-sm font-normal text-ink-muted">({items.length})</span>
                </h2>
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-600 hover:text-red-700"
                  onClick={clear}
                >
                  <Trash2 size={14} aria-hidden="true" />
                  Xóa tất cả
                </button>
              </div>

              {/* Desktop: bảng */}
              <table className="hidden w-full md:table">
                <thead>
                  <tr className="border-b border-surface-border text-xs font-semibold uppercase tracking-wide text-ink-muted">
                    <th scope="col" className="py-3 pr-4 text-left">
                      Sản phẩm
                    </th>
                    <th scope="col" className="px-3 py-3 text-right">
                      Đơn giá
                    </th>
                    <th scope="col" className="px-3 py-3 text-center">
                      Số lượng
                    </th>
                    <th scope="col" className="px-3 py-3 text-right">
                      Thành tiền
                    </th>
                    <th scope="col" className="py-3 pl-3">
                      <span className="sr-only">Xóa</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <CartItem key={item.id} item={item} onRemove={removeItem} onQuantityChange={updateQuantity} />
                  ))}
                </tbody>
              </table>

              {/* Mobile: thẻ xếp chồng */}
              <ul className="divide-y divide-surface-border md:hidden">
                {items.map((item) => (
                  <CartItem
                    key={item.id}
                    variant="card"
                    item={item}
                    onRemove={removeItem}
                    onQuantityChange={updateQuantity}
                  />
                ))}
              </ul>
            </section>

            <CartSummary items={items} />
          </div>
        )}
      </div>
    </>
  );
}
