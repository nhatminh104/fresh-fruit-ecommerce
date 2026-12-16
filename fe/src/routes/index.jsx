import { Navigate, useLocation } from 'react-router-dom';
import Loading from '../components/common/Loading';
import ErrorMessage from '../components/common/ErrorMessage';
import { useAuth } from '../hooks/useAuth';
import { getErrorMessage } from '../utils/errorMessage';
import Login from '../pages/auth/Login';
import AdminLogin from '../pages/auth/AdminLogin';
import Register from '../pages/auth/Register';
import ForgotPassword from '../pages/auth/ForgotPassword';
import ResetPassword from '../pages/auth/ResetPassword';
import Products from '../pages/user/ProductsPage';
import Categories from '../pages/user/CategoriesPage';
import ProductDetail from '../pages/user/ProductDetailPage';
import Cart from '../pages/user/CartPage';
import Checkout from '../pages/user/CheckoutPage';
import PaymentResult from '../pages/user/PaymentResultPage';
import Orders from '../pages/user/OrdersPage';
import OrderDetail from '../pages/user/OrderDetailPage';
import Wishlist from '../pages/user/WishlistPage';
import Vouchers from '../pages/user/VouchersPage';
import Reviews from '../pages/user/ReviewsPage';
import AccountProfile from '../pages/user/AccountProfile';
import AccountAddresses from '../pages/user/AccountAddresses';
import About from '../pages/user/About';
import Contact from '../pages/user/Contact';
import FAQ from '../pages/user/FAQ';
import ShippingPolicy from '../pages/user/ShippingPolicy';
import ReturnPolicy from '../pages/user/ReturnPolicy';
import PrivacyPolicy from '../pages/user/PrivacyPolicy';
import Terms from '../pages/user/Terms';
import AdminProducts from '../pages/admin/Products';
import ProductForm from '../pages/admin/ProductForm';
import AdminProductDetail from '../pages/admin/ProductDetail';
import AdminCategories from '../pages/admin/Categories';
import CategoryForm from '../pages/admin/CategoryForm';
import AdminCategoryDetail from '../pages/admin/CategoryDetail';
import AdminOrders from '../pages/admin/Orders';
import AdminOrderDetail from '../pages/admin/OrderDetail';
import Users from '../pages/admin/Users';
import UserDetail from '../pages/admin/UserDetail';
import AdminReviews from '../pages/admin/Reviews';
import AdminVouchers from '../pages/admin/Vouchers';
import VoucherForm from '../pages/admin/VoucherForm';
import AdminVoucherDetail from '../pages/admin/VoucherDetail';
import Inventory from '../pages/admin/Inventory';
import AdminAccount from '../pages/admin/Account';

// Chưa kiểm tra được phiên vì lỗi tạm thời: cho thử lại thay vì đá về trang đăng nhập.
function SessionUnavailable({ error, onRetry }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-16">
      <ErrorMessage message={getErrorMessage(error, 'Không kiểm tra được phiên đăng nhập.')} onRetry={onRetry} />
    </div>
  );
}

export function RequireCustomer({ children }) {
  const { user, initializing, sessionError, restoreSession } = useAuth();
  const location = useLocation();
  if (initializing) return <Loading />;
  if (sessionError) return <SessionUnavailable error={sessionError} onRetry={restoreSession} />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (user.role !== 'customer') return <Navigate to="/admin" replace />;
  return children;
}

export function RequireAdmin({ children }) {
  const { user, initializing, sessionError, restoreSession } = useAuth();
  const location = useLocation();
  if (initializing) return <Loading />;
  if (sessionError) return <SessionUnavailable error={sessionError} onRetry={restoreSession} />;
  if (!user) return <Navigate to="/admin-login" replace state={{ from: location }} />;
  if (user.role !== 'admin') return <Navigate to="/unauthorized" replace />;
  return children;
}

export const publicRoutes = [
  ['/products', Products],
  ['/categories', Categories],
  ['/products/:id', ProductDetail],
  ['/vouchers', Vouchers],
  ['/about', About],
  ['/contact', Contact],
  ['/faq', FAQ],
  ['/shipping-policy', ShippingPolicy],
  ['/return-policy', ReturnPolicy],
  ['/privacy-policy', PrivacyPolicy],
  ['/terms', Terms],
];

export const protectedRoutes = [
  ['/cart', Cart],
  ['/checkout', Checkout],
  ['/payment-result', PaymentResult],
  ['/orders', Orders],
  ['/orders/:id', OrderDetail],
  ['/wishlist', Wishlist],
  ['/reviews', Reviews],
  ['/profile', AccountProfile],
  ['/addresses', AccountAddresses],
];

export const authRoutes = [
  ['/login', Login],
  ['/register', Register],
  ['/forgot-password', ForgotPassword],
  ['/reset-password', ResetPassword],
];

// Đăng nhập quản trị: bố cục riêng (AuthLayout), không có header/footer cửa hàng.
export const adminAuthRoutes = [['/admin-login', AdminLogin]];

export const adminRoutes = [
  ['products', AdminProducts],
  ['products/new', ProductForm],
  ['products/:id', AdminProductDetail],
  ['products/:id/edit', ProductForm],
  ['categories', AdminCategories],
  ['categories/new', CategoryForm],
  ['categories/:id', AdminCategoryDetail],
  ['categories/:id/edit', CategoryForm],
  ['orders', AdminOrders],
  ['orders/:id', AdminOrderDetail],
  ['users', Users],
  ['users/:id', UserDetail],
  ['reviews', AdminReviews],
  ['vouchers', AdminVouchers],
  ['vouchers/new', VoucherForm],
  ['vouchers/:id', AdminVoucherDetail],
  ['vouchers/:id/edit', VoucherForm],
  ['inventory', Inventory],
  ['account', AdminAccount],
];
