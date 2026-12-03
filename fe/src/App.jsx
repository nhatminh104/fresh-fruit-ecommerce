import { Route, Routes } from 'react-router-dom';
import AdminLayout from './layouts/AdminLayout';
import AuthLayout from './layouts/AuthLayout';
import MainLayout from './layouts/MainLayout';
import ShopAuthLayout from './layouts/ShopAuthLayout';
import Dashboard from './pages/admin/Dashboard';
import NotFound from './pages/NotFound';
import Unauthorized from './pages/Unauthorized';
import HomePage from './pages/user/Home';
import ScrollToTop from './components/common/ScrollToTop';
import { RequireAdmin, RequireCustomer, adminRoutes, authRoutes, protectedRoutes, publicRoutes, adminAuthRoutes } from './routes';

export default function App() {
  return (
    <>
      <ScrollToTop />
    <Routes>
      <Route element={<MainLayout />}>
        <Route path="/" element={<HomePage />} />
        {publicRoutes.map(([path, Component]) => (
          <Route key={path} path={path} element={<Component />} />
        ))}
        <Route path="/unauthorized" element={<Unauthorized />} />
        <Route path="*" element={<NotFound />} />
      </Route>

      <Route
        element={
          <RequireCustomer>
            <MainLayout />
          </RequireCustomer>
        }
      >
        {protectedRoutes.map(([path, Component]) => (
          <Route key={path} path={path} element={<Component />} />
        ))}
      </Route>

      <Route element={<MainLayout />}>
        <Route element={<ShopAuthLayout />}>
          {authRoutes.map(([path, Component]) => (
            <Route key={path} path={path} element={<Component />} />
          ))}
        </Route>
      </Route>

      <Route element={<AuthLayout />}>
        {adminAuthRoutes.map(([path, Component]) => (
          <Route key={path} path={path} element={<Component />} />
        ))}
      </Route>

      <Route
        path="/admin"
        element={
          <RequireAdmin>
            <AdminLayout />
          </RequireAdmin>
        }
      >
        <Route index element={<Dashboard />} />
        {adminRoutes.map(([path, Component]) => (
          <Route key={path} path={path} element={<Component />} />
        ))}
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
    </>
  );
}
