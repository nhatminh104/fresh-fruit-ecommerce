import { LogIn } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';

// Khách vãng lai không nhận được mã voucher từ API: mời đăng nhập, xong quay lại đúng trang đang xem.
export default function LoginForCode({ light = false, className = '' }) {
  const location = useLocation();
  return (
    <Link
      to="/login"
      state={{ from: location }}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-colors ${
        light ? 'border-2 border-dashed border-white/70 text-white hover:bg-white/10' : 'bg-brand-500 text-white hover:bg-brand-600'
      } ${className}`}
    >
      <LogIn size={13} aria-hidden="true" />
      Đăng nhập để lấy mã
    </Link>
  );
}
