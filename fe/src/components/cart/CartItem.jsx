import { Link } from 'react-router-dom';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { formatCurrency } from '../../utils/formatCurrency';
import ProductImage from '../common/ProductImage';
import { MAX_QUANTITY_PER_ITEM, limitedByStock, maxQuantityFor } from '../../constants/businessRules';
import { decreasedQuantity, exceedsStock, isUnsellable, lineSubtotal } from '../../utils/cart';

const quantityLimitText = (item) =>
  isUnsellable(item)
    ? 'Sản phẩm đã ngừng bán'
    : limitedByStock(item.stock)
    ? `Chỉ còn ${item.stock} ${item.unit || 'sản phẩm'}`
    : `Tối đa ${MAX_QUANTITY_PER_ITEM} cho mỗi sản phẩm trong một đơn`;

function QuantityStepper({ item, itemId, atStockLimit, onQuantityChange }) {
  return (
    <div className="inline-flex h-9 items-center rounded-md border border-surface-border bg-white">
      <button
        type="button"
        onClick={() => onQuantityChange(itemId, decreasedQuantity(item))}
        className="grid h-full w-9 place-items-center text-ink hover:text-brand-600"
        aria-label={`Giảm số lượng ${item.name}`}
      >
        <Minus size={14} />
      </button>
      <span className="w-9 text-center text-sm font-bold text-ink" aria-live="polite">
        {item.quantity}
      </span>
      <button
        type="button"
        onClick={() => onQuantityChange(itemId, item.quantity + 1)}
        disabled={atStockLimit}
        title={atStockLimit ? quantityLimitText(item) : undefined}
        className="grid h-full w-9 place-items-center text-ink hover:text-brand-600 disabled:cursor-not-allowed disabled:opacity-40"
        aria-label={`Tăng số lượng ${item.name}`}
      >
        <Plus size={14} />
      </button>
    </div>
  );
}

// variant="row": một dòng <tr> trong bảng giỏ hàng (desktop); variant="card": thẻ xếp chồng (mobile).
export default function CartItem({ item, onRemove, onQuantityChange, variant = 'row' }) {
  const itemId = item.id || item._id;
  const image = item.images?.[0] || item.image;
  const subtotal = lineSubtotal(item);
  // Không cho tăng quá tồn kho hiện có và trần 50 mỗi sản phẩm (backend vẫn kiểm tra lại).
  const maxQuantity = maxQuantityFor(item.stock);
  const unsellable = isUnsellable(item);
  const atStockLimit = unsellable || item.quantity >= maxQuantity;
  const stepper = (
    <QuantityStepper item={item} itemId={itemId} atStockLimit={atStockLimit} onQuantityChange={onQuantityChange} />
  );

  const thumb = (size) => (
    <Link
      to={`/products/${itemId}`}
      className={`${size} shrink-0 overflow-hidden rounded-md border border-surface-border bg-surface-subtle`}
    >
      <ProductImage src={image} alt={item.name} className="h-full w-full" imgClassName="p-1" />
    </Link>
  );

  const nameBlock = (
    <div className="min-w-0">
      <Link
        to={`/products/${itemId}`}
        className="line-clamp-2 text-sm font-semibold text-ink transition-colors hover:text-brand-600"
      >
        {item.name}
      </Link>
      {item.unit && <p className="mt-0.5 text-xs text-ink-muted">Đơn vị: {item.unit}</p>}
      {unsellable && <p className="mt-0.5 text-xs font-semibold text-red-600">Ngừng bán, vui lòng xóa khỏi giỏ</p>}
      {exceedsStock(item) && (
        <p className="mt-0.5 text-xs font-semibold text-red-600">
          {maxQuantity > 0 ? `Chỉ còn ${maxQuantity} ${item.unit || 'sản phẩm'}, vui lòng giảm số lượng` : 'Đã hết hàng, vui lòng xóa khỏi giỏ'}
        </p>
      )}
    </div>
  );

  if (variant === 'card') {
    return (
      <li className="flex gap-3 py-4">
        {thumb('h-20 w-20')}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            {nameBlock}
            <button
              type="button"
              onClick={() => onRemove(itemId)}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-ink-muted hover:bg-red-50 hover:text-red-600"
              aria-label={`Xóa ${item.name} khỏi giỏ hàng`}
            >
              <Trash2 size={16} />
            </button>
          </div>
          <p className="mt-1 text-sm font-bold text-brand-600">{formatCurrency(item.price)}</p>
          <div className="mt-2 flex items-center justify-between gap-2">
            {stepper}
            <span className="text-sm font-bold text-ink">{formatCurrency(subtotal)}</span>
          </div>
        </div>
      </li>
    );
  }

  return (
    <tr className="border-b border-surface-border last:border-b-0">
      <td className="py-4 pr-4">
        <div className="flex items-center gap-3">
          {thumb('h-16 w-16')}
          {nameBlock}
        </div>
      </td>
      <td className="px-3 py-4 text-right text-sm font-bold text-brand-600">{formatCurrency(item.price)}</td>
      <td className="px-3 py-4 text-center">{stepper}</td>
      <td className="px-3 py-4 text-right text-sm font-bold text-ink">{formatCurrency(subtotal)}</td>
      <td className="py-4 pl-3 text-right">
        <button
          type="button"
          onClick={() => onRemove(itemId)}
          className="grid h-9 w-9 place-items-center rounded-md text-ink-muted transition-colors hover:bg-red-50 hover:text-red-600"
          title="Xóa sản phẩm"
          aria-label={`Xóa ${item.name} khỏi giỏ hàng`}
        >
          <Trash2 size={16} />
        </button>
      </td>
    </tr>
  );
}
