import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import AdminHeader from '../components/admin/AdminHeader';
import AdminSidebar from '../components/admin/AdminSidebar';
import { useAuth } from '../hooks/useAuth';
import { AdminCountersContext } from '../hooks/useAdminCounters';
import { getCounters } from '../services/adminService';

export default function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [stats, setStats] = useState(null);
  const { pathname, search } = useLocation();
  const { logout } = useAuth();
  const navigate = useNavigate();
  // Chỉ nhận kết quả của lần gọi mới nhất, tránh phản hồi cũ về sau ghi đè số mới.
  const requestId = useRef(0);

  const refreshCounters = useCallback(() => {
    const current = ++requestId.current;
    getCounters()
      .then((counters) => current === requestId.current && setStats(counters))
      .catch(() => {});
  }, []);

  // Số đếm trên topbar/sidebar: làm mới khi đổi trang hoặc đổi query (?tab=contacts),
  // còn sau thao tác (đổi trạng thái đơn, chỉnh kho, trả lời liên hệ) trang tự gọi refreshCounters.
  useEffect(() => {
    refreshCounters();
    return () => {
      requestId.current += 1;
    };
  }, [pathname, search, refreshCounters]);

  useEffect(() => setSidebarOpen(false), [pathname]);

  const countersValue = useMemo(() => ({ refreshCounters }), [refreshCounters]);

  const handleLogout = async () => {
    await logout();
    navigate('/admin-login');
  };

  return (
    <AdminCountersContext.Provider value={countersValue}>
      <div className="flex min-h-screen bg-surface-subtle text-ink">
        <AdminSidebar
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          onLogout={handleLogout}
          badges={{
            '/admin/orders': { count: stats?.pendingOrders },
            '/admin/inventory': { count: stats?.lowStockCount },
            // Badge là số liên hệ chưa trả lời nên mở thẳng tab Liên hệ, không phải tab Đánh giá mặc định.
            '/admin/reviews': { count: stats?.openContacts, to: '/admin/reviews?tab=contacts', label: 'Liên hệ chưa trả lời' },
          }}
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <AdminHeader onMenuClick={() => setSidebarOpen(true)} onLogout={handleLogout} stats={stats} />
          <main className="min-w-0 flex-1 p-4 sm:p-6">
            <Outlet />
          </main>
        </div>
      </div>
    </AdminCountersContext.Provider>
  );
}
