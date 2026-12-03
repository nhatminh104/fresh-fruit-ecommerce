import { Outlet } from 'react-router-dom';
import { Check } from 'lucide-react';
import { Logo } from '../components/layout/Header';

const IMAGE = 'https://images.unsplash.com/photo-1610832958506-aa56368176cf?auto=format&fit=crop&w=1200&q=80';

// Trang đăng nhập / đăng ký: cột ảnh trái cây với tiêu đề chữ viết tay, cột form bên phải.
// Mobile: chỉ còn cột form.
export default function AuthLayout() {
  return (
    <main className="grid min-h-screen bg-white lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-brand-600 lg:block">
        <img src={IMAGE} alt="" className="absolute inset-0 h-full w-full object-cover" />
        {/* Lớp phủ đậm dần xuống dưới để chữ trắng đủ tương phản */}
        <div className="absolute inset-0 bg-gradient-to-t from-brand-900/95 via-brand-900/50 to-brand-900/10" aria-hidden="true" />
        <div className="relative flex h-full flex-col justify-end p-12 text-white">
          <p className="font-script text-5xl leading-tight">Tươi ngon mỗi ngày</p>
          <p className="mt-3 max-w-md text-lg">Trái cây tuyển chọn theo mùa, giao tận nhà.</p>
          <ul className="mt-6 space-y-2 text-sm">
            {['Miễn phí giao hàng cho đơn từ 500.000đ', 'Thanh toán khi nhận hàng (COD)', 'Đổi trả trong 24h nếu hư hỏng, sai đơn'].map((text) => (
              <li key={text} className="flex items-center gap-2">
                <span className="grid h-5 w-5 place-items-center rounded-full bg-white/20">
                  <Check size={13} aria-hidden="true" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="flex flex-col px-5 py-8 sm:px-10">
        <Logo />
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-md">
            <Outlet />
          </div>
        </div>
      </div>
    </main>
  );
}
