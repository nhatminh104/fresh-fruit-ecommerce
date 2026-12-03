import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, LogOut, UserRound } from 'lucide-react';
import AccountLayout from '../../layouts/AccountLayout';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
import Loading from '../../components/common/Loading';
import ErrorMessage from '../../components/common/ErrorMessage';
import * as userService from '../../services/userService';
import * as authService from '../../services/authService';
import { useAuth } from '../../hooks/useAuth';
import { getErrorMessage } from '../../utils/errorMessage';

const TITLE = 'Hồ sơ tài khoản';

function SuccessNote({ children }) {
  return (
    <p role="status" className="mt-4 rounded-md border border-brand-200 bg-brand-50 px-4 py-3 text-sm font-semibold text-brand-800">
      {children}
    </p>
  );
}

export default function AccountProfile() {
  const { logout, setUser } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(null);
  // Lỗi tải hồ sơ thay cả trang; lỗi lưu chỉ hiện phía trên form.
  const [loadError, setLoadError] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [loggingOutAll, setLoggingOutAll] = useState(false);
  useEffect(() => {
    userService
      .getProfile()
      .then((user) =>
        setForm({ fullName: user.fullName || '', phone: user.phone || '', email: user.email || '' })
      )
      .catch((requestError) => setLoadError(getErrorMessage(requestError, 'Không thể tải hồ sơ.')));
  }, []);
  if (loadError)
    return (
      <AccountLayout title={TITLE}>
        <ErrorMessage message={loadError} />
      </AccountLayout>
    );
  if (!form)
    return (
      <AccountLayout title={TITLE}>
        <Loading />
      </AccountLayout>
    );
  const update = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));
  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const user = await userService.updateProfile({ fullName: form.fullName, phone: form.phone });
      setForm((current) => ({ ...current, fullName: user.fullName, phone: user.phone }));
      // Header đọc tên từ AuthContext: cập nhật để hiện tên mới ngay.
      setUser((current) => (current ? { ...current, fullName: user.fullName, phone: user.phone } : current));
      setMessage('Cập nhật hồ sơ thành công.');
    } catch (saveError) {
      setError(getErrorMessage(saveError, 'Không thể cập nhật hồ sơ.'));
    } finally {
      setSaving(false);
    }
  };
  const updatePassword = (field) => (event) => setPasswordForm((current) => ({ ...current, [field]: event.target.value }));
  const changePassword = async (event) => {
    event.preventDefault();
    setPasswordError('');
    setPasswordMessage('');
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError('Mật khẩu mới và xác nhận không khớp.');
      return;
    }
    setPasswordSaving(true);
    try {
      await authService.changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword
      });
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setPasswordMessage('Đổi mật khẩu thành công. Vui lòng đăng nhập lại.');
      setTimeout(async () => {
        await logout();
        navigate('/login');
      }, 1500);
    } catch (saveError) {
      setPasswordError(getErrorMessage(saveError, 'Không thể đổi mật khẩu.'));
    } finally {
      setPasswordSaving(false);
    }
  };
  const logoutAllSessions = async () => {
    setLoggingOutAll(true);
    try {
      await authService.logoutAll();
    } catch {
      // Vẫn đăng xuất local dù API lỗi
    } finally {
      await logout();
      navigate('/login');
    }
  };
  return (
    <AccountLayout title={TITLE}>
      <div className="space-y-6">
        <section className="rounded-lg border border-surface-border p-4 sm:p-5">
          <h3 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
            <UserRound size={18} className="text-brand-600" aria-hidden="true" /> Thông tin cá nhân
          </h3>
          {error && <ErrorMessage className="mt-4" message={error} />}
          {message && <SuccessNote>{message}</SuccessNote>}
          <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={submit}>
            <Input label="Họ và tên" value={form.fullName} onChange={update('fullName')} required />
            <Input label="Số điện thoại" value={form.phone} onChange={update('phone')} />
            <Input className="sm:col-span-2" label="Email" value={form.email} readOnly />
            <div className="flex justify-end sm:col-span-2">
              <Button type="submit" disabled={saving}>
                {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
              </Button>
            </div>
          </form>
        </section>

        <section className="rounded-lg border border-surface-border p-4 sm:p-5">
          <h3 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
            <KeyRound size={18} className="text-brand-600" aria-hidden="true" /> Đổi mật khẩu
          </h3>
          {passwordError && <ErrorMessage className="mt-4" message={passwordError} />}
          {passwordMessage && <SuccessNote>{passwordMessage}</SuccessNote>}
          <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={changePassword}>
            <Input
              className="sm:col-span-2"
              label="Mật khẩu hiện tại"
              type="password"
              value={passwordForm.currentPassword}
              onChange={updatePassword('currentPassword')}
              required
              autoComplete="current-password"
            />
            <Input
              label="Mật khẩu mới"
              type="password"
              value={passwordForm.newPassword}
              onChange={updatePassword('newPassword')}
              required
              autoComplete="new-password"
            />
            <Input
              label="Xác nhận mật khẩu mới"
              type="password"
              value={passwordForm.confirmPassword}
              onChange={updatePassword('confirmPassword')}
              required
              autoComplete="new-password"
            />
            <div className="flex justify-end sm:col-span-2">
              <Button type="submit" disabled={passwordSaving}>
                {passwordSaving ? 'Đang đổi...' : 'Đổi mật khẩu'}
              </Button>
            </div>
          </form>
        </section>

        <section className="flex flex-col gap-4 rounded-lg border border-red-200 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div>
            <h3 className="flex items-center gap-2 font-display text-base font-bold text-ink">
              <LogOut size={17} className="text-red-600" aria-hidden="true" /> Đăng xuất mọi thiết bị
            </h3>
            <p className="mt-1 text-sm text-ink-muted">Thu hồi toàn bộ phiên đăng nhập của tài khoản, kể cả thiết bị khác.</p>
          </div>
          <Button className="shrink-0" variant="danger" disabled={loggingOutAll} onClick={logoutAllSessions}>
            {loggingOutAll ? 'Đang xử lý...' : 'Đăng xuất tất cả'}
          </Button>
        </section>
      </div>
    </AccountLayout>
  );
}
