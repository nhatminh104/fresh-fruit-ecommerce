import { useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import Input from '../../components/common/Input';
import * as authService from '../../services/authService';
import { getErrorMessage } from '../../utils/errorMessage';
import { isEmail } from '../../utils/validators';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!isEmail(email)) {
      setError('Vui lòng nhập email hợp lệ.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      setResult(await authService.forgotPassword(email.trim()));
    } catch (submitError) {
      setError(getErrorMessage(submitError, 'Không thể gửi yêu cầu đặt lại mật khẩu.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full">
      <h1 className="font-display text-3xl font-bold text-ink">Quên mật khẩu</h1>
      <p className="mt-1 text-sm text-ink-muted">Nhập email đã đăng ký để nhận liên kết đặt lại mật khẩu.</p>

      {error && (
        <div className="mt-5">
          <ErrorMessage message={error} />
        </div>
      )}

      {result ? (
        <div className="mt-6 space-y-4">
          <p role="status" className="rounded-md bg-brand-50 p-4 text-sm text-brand-800">
            Nếu email đã được đăng ký, yêu cầu đặt lại mật khẩu đã được ghi nhận.
          </p>
          {!result.resetToken && (
            <p className="rounded-md border border-surface-border bg-surface-subtle p-4 text-sm text-ink-muted">
              Cửa hàng chưa gửi email tự động. Vui lòng liên hệ cửa hàng: quản trị viên sẽ cấp cho bạn một mật khẩu tạm, hãy đổi mật khẩu ngay sau khi đăng nhập.
            </p>
          )}
          {result.resetToken && (
            <div className="rounded-md border border-accent/50 bg-accent-light p-4 text-sm text-ink">
              <p className="font-semibold text-ink">Môi trường phát triển</p>
              <p className="mt-1">
                Email chưa được cấu hình, dùng liên kết bên dưới để đặt lại mật khẩu. Liên kết hết hạn sau{' '}
                {result.expiresInMinutes} phút.
              </p>
              <Link
                className="mt-3 inline-flex font-semibold text-brand-600 hover:text-brand-700"
                to={`/reset-password?token=${encodeURIComponent(result.resetToken)}`}
              >
                Đặt lại mật khẩu ngay
              </Link>
            </div>
          )}
          <Link className="inline-flex text-sm font-semibold text-brand-600 hover:text-brand-700" to="/login">
            Quay lại đăng nhập
          </Link>
        </div>
      ) : (
        <form className="mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
          <Input
            label="Email"
            type="email"
            name="email"
            autoComplete="email"
            placeholder="ban@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
          <Button
            type="submit"
            disabled={submitting}
            className="h-11 w-full"
          >
            <KeyRound size={17} aria-hidden="true" />
            {submitting ? 'Đang gửi...' : 'Gửi yêu cầu'}
          </Button>
          <Link className="inline-flex text-sm font-semibold text-brand-600 hover:text-brand-700" to="/login">
            Quay lại đăng nhập
          </Link>
        </form>
      )}
    </div>
  );
}
