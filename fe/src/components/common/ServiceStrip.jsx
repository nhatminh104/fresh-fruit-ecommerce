import { Headphones, RotateCcw, Truck, Wallet } from 'lucide-react';
import { FREE_SHIPPING_MIN } from '../../constants/shipping';
import { HOTLINE } from '../../constants/contact';

// Dải 4 cam kết, nội dung đúng với chính sách giao hàng / thanh toán / đổi trả của shop.
const ITEMS = [
  { icon: Truck, title: 'Miễn phí giao hàng', text: `Đơn từ ${FREE_SHIPPING_MIN}` },
  { icon: Headphones, title: `Hotline ${HOTLINE}`, text: '8:00 – 21:00 mỗi ngày' },
  { icon: Wallet, title: 'COD & thanh toán online', text: 'Trả khi nhận hàng' },
  { icon: RotateCcw, title: 'Đổi trả 24h', text: 'Nếu hư hỏng, sai đơn' },
];

export default function ServiceStrip({ className = '' }) {
  return (
    <div className={`grid grid-cols-2 divide-surface-border rounded-lg border border-surface-border bg-white lg:grid-cols-4 lg:divide-x ${className}`}>
      {ITEMS.map(({ icon: Icon, title, text }) => (
        <div key={title} className="flex items-center gap-3 p-4">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-brand-50 text-brand-500">
            <Icon size={20} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wide text-ink">{title}</p>
            <p className="text-xs text-ink-muted">{text}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
