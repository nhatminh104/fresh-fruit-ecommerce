import ErrorMessage from './ErrorMessage';
import { useAuth } from '../../hooks/useAuth';
import { getErrorMessage } from '../../utils/errorMessage';

// Chưa kiểm tra được phiên vì lỗi tạm thời (mất mạng, server lỗi): phiên vẫn còn, cho thử lại thay vì bắt đăng nhập lại.
export default function SessionUnavailable({ className = '' }) {
  const { sessionError, restoreSession } = useAuth();
  if (!sessionError) return null;
  return (
    <div className={`mx-auto px-4 ${className}`}>
      <ErrorMessage message={`Chưa tải được tài khoản của bạn. ${getErrorMessage(sessionError)}`} onRetry={restoreSession} />
    </div>
  );
}
