import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../common/Button';
import ErrorMessage from '../common/ErrorMessage';
import Input from '../common/Input';
import * as authService from '../../services/authService';
import { useAuth } from '../../hooks/useAuth';
import { getErrorMessage } from '../../utils/errorMessage';

const EMPTY = { currentPassword: '', newPassword: '', confirmPassword: '' };

export function SuccessNote({ children }) {
  return (
    <p role="status" className="mt-4 rounded-md border border-brand-200 bg-brand-50 px-4 py-3 text-sm font-semibold text-brand-800">
      {children}
    </p>
  );
}

// Đổi mật khẩu của chính mình (Khách hàng và Admin). Đổi xong mọi phiên bị thu hồi nên quay về trang đăng nhập (loginPath).
export default function ChangePasswordForm({ loginPath }) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const field = (name) => ({
    type: 'password',
    required: true,
    value: form[name],
    onChange: (event) => setForm((current) => ({ ...current, [name]: event.target.value })),
  });

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    if (form.newPassword !== form.confirmPassword) {
      setError('Mật khẩu mới và xác nhận không khớp.');
      return;
    }
    setSaving(true);
    try {
      await authService.changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword });
      setForm(EMPTY);
      setMessage('Đổi mật khẩu thành công. Vui lòng đăng nhập lại.');
      setTimeout(async () => {
        await logout();
        navigate(loginPath);
      }, 1500);
    } catch (saveError) {
      setError(getErrorMessage(saveError, 'Không thể đổi mật khẩu.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {error && <ErrorMessage className="mt-4" message={error} />}
      {message && <SuccessNote>{message}</SuccessNote>}
      <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={submit}>
        <Input className="sm:col-span-2" label="Mật khẩu hiện tại" autoComplete="current-password" {...field('currentPassword')} />
        <Input label="Mật khẩu mới" autoComplete="new-password" {...field('newPassword')} />
        <Input label="Xác nhận mật khẩu mới" autoComplete="new-password" {...field('confirmPassword')} />
        <div className="flex justify-end sm:col-span-2">
          <Button type="submit" disabled={saving}>
            {saving ? 'Đang đổi...' : 'Đổi mật khẩu'}
          </Button>
        </div>
      </form>
    </>
  );
}
