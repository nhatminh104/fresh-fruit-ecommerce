import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, LogIn } from 'lucide-react';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import { Logo } from '../../components/layout/Header';
import { inputCls, labelCls } from '../../components/admin/adminStyles';
import { useAuth } from '../../hooks/useAuth';
import { getErrorMessage } from '../../utils/errorMessage';
import { isEmail, isRequired } from '../../utils/validators';

// Màn đăng nhập riêng cho quản trị viên: đứng độc lập (không header/footer cửa hàng),
// cùng logic đăng nhập với Login.jsx nhưng gửi role 'admin' để backend kiểm tra vai trò.
export default function AdminLogin() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : '/'} replace />;

  const update = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!isEmail(form.email) || !isRequired(form.password)) {
      setError('Vui lòng nhập email hợp lệ và mật khẩu.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const currentUser = await login({ email: form.email.trim(), password: form.password, role: 'admin' });
      const from = location.state?.from;
      const destination = from ? `${from.pathname || ''}${from.search || ''}` : null;
      navigate(destination || (currentUser.role === 'admin' ? '/admin' : '/'), { replace: true });
    } catch (submitError) {
      setError(getErrorMessage(submitError, 'Đăng nhập không thành công.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-surface-subtle px-4 py-10">
      <div className="w-full max-w-md">
        <div className="rounded-xl border border-surface-border bg-white p-6 shadow-subtle sm:p-8">
          <div className="flex justify-center">
            <Logo />
          </div>
          <div className="mt-6 text-center">
            <h1 className="font-display text-2xl font-bold text-ink">Đăng nhập quản trị</h1>
            <p className="mt-1 text-sm text-ink-muted">Trang đăng nhập dành riêng cho quản trị viên cửa hàng.</p>
          </div>

          {error && (
            <div className="mt-5">
              <ErrorMessage message={error} />
            </div>
          )}

          <form className="mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
            <div className="space-y-1.5">
              <label htmlFor="admin-email" className={labelCls}>
                Email
              </label>
              <input
                id="admin-email"
                type="email"
                name="email"
                autoComplete="email"
                placeholder="admin@example.com"
                value={form.email}
                onChange={update('email')}
                required
                className={inputCls}
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="admin-password" className={labelCls}>
                  Mật khẩu
                </label>
                <Link className="text-xs font-semibold text-brand-600 hover:text-brand-700" to="/forgot-password">
                  Quên mật khẩu?
                </Link>
              </div>
              <input
                id="admin-password"
                type="password"
                name="password"
                autoComplete="current-password"
                placeholder="Nhập mật khẩu"
                value={form.password}
                onChange={update('password')}
                required
                className={inputCls}
              />
            </div>
            <Button type="submit" disabled={submitting} className="h-11 w-full">
              <LogIn size={17} aria-hidden="true" />
              {submitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
            </Button>
          </form>
        </div>

        <div className="mt-5 text-center">
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-muted hover:text-brand-600">
            <ArrowLeft size={15} aria-hidden="true" /> Về cửa hàng
          </Link>
        </div>
      </div>
    </main>
  );
}
