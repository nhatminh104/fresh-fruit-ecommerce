import { useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import AdminHeader from '../components/admin/AdminHeader';
import AdminSidebar from '../components/admin/AdminSidebar';
import { useAuth } from '../hooks/useAuth';
import { getCounters } from '../services/adminService';

export default function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [stats, setStats] = useState(null);
  const { pathname } = useLocation();
  const { logout } = useAuth();
  const navigate = useNavigate();

  // Số đếm trên topbar/sidebar (đơn chờ xác nhận, sắp hết hàng): làm mới mỗi lần đổi trang.
  useEffect(() => {
    let active = true;
    getCounters()
      .then((counters) => active && setStats(counters))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pathname]);

  useEffect(() => setSidebarOpen(false), [pathname]);

  const handleLogout = async () => {
    await logout();
    navigate('/admin-login');
  };

  return (
    <div className="flex min-h-screen bg-surface-subtle text-ink">
      <AdminSidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onLogout={handleLogout}
        badges={{ '/admin/orders': stats?.pendingOrders, '/admin/inventory': stats?.lowStockCount, '/admin/reviews': stats?.openContacts }}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <AdminHeader onMenuClick={() => setSidebarOpen(true)} onLogout={handleLogout} stats={stats} />
        <main className="min-w-0 flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
