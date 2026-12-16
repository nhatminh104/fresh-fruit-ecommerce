import { CalendarClock, Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { formatCurrency } from '../../utils/formatCurrency';
import { voucherAmount, voucherCap } from '../../utils/discount';
import { useToast } from '../../contexts/ToastContext';
import LoginForCode from './LoginForCode';

// Thẻ voucher kiểu phiếu giảm giá: khối màu bên trái ghi mức Giảm giá voucher,
// bên phải là mã, điều kiện, hạn dùng và nút sao chép; ngăn cách bằng đường cắt nét đứt.
// Khách vãng lai không có mã (API ẩn): hiện nút đăng nhập để lấy mã.
export default function VoucherCard({ voucher }) {
  const [copied, setCopied] = useState(false);
  const toast = useToast();
  const amount = voucherAmount(voucher);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(voucher.code);
      setCopied(true);
      toast.success(`Đã sao chép mã ${voucher.code}`);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Không thể sao chép mã. Vui lòng copy thủ công.');
    }
  };

  return (
    <article className="relative flex overflow-hidden rounded-lg border border-surface-border bg-white shadow-subtle">
      <div className="flex w-28 shrink-0 flex-col items-center justify-center bg-brand-500 px-2 py-5 text-center text-white sm:w-32">
        <span className="text-[11px] font-bold uppercase tracking-wider text-white">Voucher</span>
        <span className="mt-1 break-words font-display text-lg font-bold leading-tight sm:text-xl">{amount}</span>
      </div>

      {/* Đường cắt nét đứt + hai khấc bán nguyệt */}
      <div className="relative w-0 border-l-2 border-dashed border-surface-border" aria-hidden="true">
        <span className="absolute -left-2 -top-2 h-4 w-4 rounded-full border border-surface-border bg-white" />
        <span className="absolute -bottom-2 -left-2 h-4 w-4 rounded-full border border-surface-border bg-white" />
      </div>

      <div className="flex min-w-0 flex-1 flex-col p-4">
        <p className="truncate font-display text-lg font-bold tracking-wider text-brand-700">{voucher.code || '••••••'}</p>
        <p className="mt-1 line-clamp-2 text-sm text-ink-muted">{voucher.description || `${amount} cho đơn hàng`}</p>
        <p className="mt-2 text-xs text-ink">
          Đơn từ <strong>{formatCurrency(voucher.minOrderValue || 0)}</strong>
          {voucherCap(voucher) && ` · Giảm ${voucherCap(voucher)}`}
        </p>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          {voucher.endDate && (
            <span className="inline-flex items-center gap-1 text-xs text-ink-muted">
              <CalendarClock size={13} aria-hidden="true" />
              HSD {new Date(voucher.endDate).toLocaleDateString('vi-VN')}
            </span>
          )}
          {!voucher.code ? (
            <LoginForCode className="ml-auto" />
          ) : (
          <button
            type="button"
            onClick={copyCode}
            aria-label={copied ? `Đã sao chép mã ${voucher.code}` : `Sao chép mã ${voucher.code}`}
            className={`ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-colors ${
              copied
                ? 'border border-brand-500 bg-brand-50 text-brand-700'
                : 'bg-brand-500 text-white hover:bg-brand-600'
            }`}
          >
            {copied ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
            {copied ? 'Đã chép' : 'Sao chép'}
          </button>
          )}
        </div>
      </div>
    </article>
  );
}
