import { Outlet, useLocation } from 'react-router-dom';
import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
import SessionUnavailable from '../components/common/SessionUnavailable';

export default function MainLayout() {
  const { pathname } = useLocation();
  return (
    <div className="flex min-h-screen flex-col bg-white text-ink">
      <Header />
      <SessionUnavailable className="w-full max-w-7xl pt-4 sm:px-6 lg:px-8" />
      <div className="flex-1">
        <Outlet />
      </div>
      {/* Trang chủ đã có dải cam kết ngay dưới banner, footer không lặp lại */}
      <Footer showServices={pathname !== '/'} />
    </div>
  );
}
