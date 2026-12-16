import { Copy } from 'lucide-react';
import ProductImage from '../common/ProductImage';
import { formatCurrency } from '../../utils/formatCurrency';
import { useToast } from '../../contexts/ToastContext';
import { voucherAmount, voucherCap } from '../../utils/discount';
import LoginForCode from '../voucher/LoginForCode';

const voucherExpiry = (voucher) => (voucher.endDate ? `HSD ${new Date(voucher.endDate).toLocaleDateString('vi-VN')}` : '');

function CopyCode({ code, light = false }) {
  const toast = useToast();
  if (!code) return <LoginForCode light={light} />;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success(`Đã sao chép mã ${code}`);
    } catch {
      toast.info(`Mã ưu đãi: ${code}`);
    }
  };
  return (
    <button
      type="button"
      onClick={copy}
      className={`inline-flex items-center gap-2 rounded-md border-2 border-dashed px-3 py-1.5 text-sm font-bold tracking-wider ${
        light ? 'border-white/70 text-white hover:bg-white/10' : 'border-brand-400 bg-white text-brand-700 hover:bg-brand-50'
      }`}
      aria-label={`Sao chép mã ${code}`}
    >
      {code} <Copy size={14} aria-hidden="true" />
    </button>
  );
}

// Banner dọc ở sidebar, dùng mã voucher thật.
export function VoucherPromoTall({ voucher, image }) {
  if (!voucher) return null;
  return (
    <div className="relative overflow-hidden rounded-lg bg-brand-600 p-5 text-white">
      <p className="font-script text-2xl">Ưu đãi cho bạn</p>
      <p className="mt-1 font-display text-3xl font-bold">{voucherAmount(voucher)}</p>
      <p className="mt-1 text-xs text-white/90">
        Đơn từ {formatCurrency(voucher.minOrderValue || 0)}
        {voucherCap(voucher) && ` · Giảm ${voucherCap(voucher)}`}
        {voucherExpiry(voucher) && ` · ${voucherExpiry(voucher)}`}
      </p>
      <div className="mt-4">
        <CopyCode code={voucher.code} light />
      </div>
      {image && <ProductImage src={image} alt="" className="mx-auto mt-4 h-36 w-36" />}
    </div>
  );
}

// Banner ngang giữa trang.
export function VoucherPromoWide({ voucher, image }) {
  if (!voucher) return null;
  return (
    <div className="relative flex flex-col items-start gap-4 overflow-hidden rounded-lg border border-brand-100 bg-gradient-to-r from-brand-100 to-brand-50 p-6 sm:flex-row sm:items-center sm:p-8">
      <div className="flex-1">
        <p className="font-script text-2xl text-brand-600">Nhập mã khi thanh toán</p>
        <p className="mt-1 font-display text-2xl font-bold text-ink sm:text-3xl">
          {voucherAmount(voucher)} <span className="text-base font-semibold text-ink-muted">{voucherCap(voucher) && `${voucherCap(voucher)} `}cho đơn từ {formatCurrency(voucher.minOrderValue || 0)}</span>
        </p>
        {voucher.description && <p className="mt-1 text-sm text-ink-muted">{voucher.description}</p>}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <CopyCode code={voucher.code} />
          {voucherExpiry(voucher) && <span className="text-xs text-ink-muted">{voucherExpiry(voucher)}</span>}
        </div>
      </div>
      {image && <ProductImage src={image} alt="" className="hidden h-32 w-32 shrink-0 sm:block" />}
    </div>
  );
}
