import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Truck } from 'lucide-react';
import { formatCurrency } from '../../utils/formatCurrency';
import { FREE_SHIPPING_THRESHOLD, shippingFeeFor } from '../../constants/businessRules';
import { cartSubtotal, isUnsellable } from '../../utils/cart';

export default function CartSummary({ items = [] }) {
  // Tạm tính chỉ gồm sản phẩm còn bán; dòng ngừng bán phải xóa trước khi thanh toán.
  const buyable = items.filter((item) => !isUnsellable(item));
  const hasUnsellable = buyable.length < items.length;
  const subtotal = cartSubtotal(buyable);
  const freeshipThreshold = FREE_SHIPPING_THRESHOLD;
  const shippingFee = shippingFeeFor(subtotal);
  const isFreeship = shippingFee === 0;
  const total = subtotal + shippingFee;
  const amountNeededForFreeship = Math.max(0, freeshipThreshold - subtotal);
  const progressPercent = Math.min(100, Math.round((subtotal / freeshipThreshold) * 100));

  return (
    <aside className="h-fit rounded-lg border border-surface-border bg-white p-5 shadow-subtle lg:sticky lg:top-52">
      <h2 className="border-b border-surface-border pb-3 font-display text-lg font-bold text-ink">Tóm tắt đơn hàng</h2>

      {/* Tiến độ miễn phí giao hàng */}
      <div className="mt-4 rounded-md border border-brand-100 bg-brand-50 p-3">
        <p className="flex items-start gap-2 text-xs font-semibold text-brand-700">
          {isFreeship ? (
            <>
              <CheckCircle2 size={16} className="shrink-0 text-brand-600" aria-hidden="true" />
              <span>Đơn hàng của bạn được miễn phí giao hàng.</span>
            </>
          ) : (
            <>
              <Truck size={16} className="shrink-0 text-brand-600" aria-hidden="true" />
              <span>
                Mua thêm <strong>{formatCurrency(amountNeededForFreeship)}</strong> để được miễn phí giao hàng
              </span>
            </>
          )}
        </p>
        <div
          className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-brand-100"
          role="progressbar"
          aria-label="Tiến độ miễn phí giao hàng"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progressPercent}
        >
          <div className="h-full rounded-full bg-brand-500 transition-all duration-500" style={{ width: `${progressPercent}%` }} />
        </div>
      </div>

      <dl className="mt-4 space-y-3 border-b border-surface-border pb-4 text-sm">
        <div className="flex items-center justify-between">
          <dt className="text-ink-muted">Tạm tính ({buyable.length} sản phẩm)</dt>
          <dd className="font-semibold text-ink">{formatCurrency(subtotal)}</dd>
        </div>
        <div className="flex items-center justify-between">
          <dt className="text-ink-muted">Phí giao hàng</dt>
          <dd className={isFreeship ? 'font-semibold text-brand-700' : 'font-semibold text-ink'}>
            {isFreeship ? 'Miễn phí' : formatCurrency(shippingFee)}
          </dd>
        </div>
      </dl>

      <div className="mt-4 flex items-baseline justify-between">
        <span className="font-semibold text-ink">Tổng cộng</span>
        <span className="font-display text-2xl font-bold text-brand-600">{formatCurrency(total)}</span>
      </div>

      <div className="mt-5 space-y-2">
        {hasUnsellable ? (
          <>
            <p className="text-xs font-semibold text-red-600" role="alert">
              Giỏ có sản phẩm đã ngừng bán, hãy xóa khỏi giỏ để thanh toán.
            </p>
            <button type="button" className="btn-primary w-full" disabled>
              <span>Tiến hành thanh toán</span>
              <ArrowRight size={18} aria-hidden="true" />
            </button>
          </>
        ) : (
          <Link to="/checkout" className="btn-primary w-full">
            <span>Tiến hành thanh toán</span>
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        )}
        <Link to="/products" className="btn-secondary w-full">
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Tiếp tục mua sắm</span>
        </Link>
      </div>
    </aside>
  );
}
