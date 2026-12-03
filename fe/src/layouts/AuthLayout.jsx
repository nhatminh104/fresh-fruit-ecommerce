import { Outlet } from 'react-router-dom';
import { Logo } from '../components/layout/Header';
import AuthPerks from '../components/auth/AuthPerks';
import { AUTH_HEADLINE, AUTH_IMAGE, AUTH_TAGLINE } from '../constants/authPanel';

// Trang đăng nhập / đăng ký: cột ảnh trái cây với tiêu đề chữ viết tay, cột form bên phải.
// Mobile: chỉ còn cột form.
export default function AuthLayout() {
  return (
    <main className="grid min-h-screen bg-white lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-brand-600 lg:block">
        <img src={AUTH_IMAGE} alt="" className="absolute inset-0 h-full w-full object-cover" />
        {/* Lớp phủ đậm dần xuống dưới để chữ trắng đủ tương phản */}
        <div className="absolute inset-0 bg-gradient-to-t from-brand-900/95 via-brand-900/50 to-brand-900/10" aria-hidden="true" />
        <div className="relative flex h-full flex-col justify-end p-12 text-white">
          <p className="font-script text-5xl leading-tight">{AUTH_HEADLINE}</p>
          <p className="mt-3 max-w-md text-lg">{AUTH_TAGLINE}</p>
          <AuthPerks className="mt-6 space-y-2" />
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
