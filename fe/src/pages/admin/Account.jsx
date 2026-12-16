import ChangePasswordForm from '../../components/account/ChangePasswordForm';
import { AdminPage, Panel } from '../../components/admin/AdminUI';
import { useAuth } from '../../hooks/useAuth';

// Tài khoản của chính Admin đang đăng nhập: đổi mật khẩu.
export default function Account() {
  const { user } = useAuth();
  return (
    <AdminPage className="max-w-3xl">
      <Panel title="Đổi mật khẩu" subtitle={`${user?.fullName || 'Quản trị viên'} · ${user?.email || ''}`}>
        <p className="text-sm text-ink-muted">Đổi xong bạn sẽ bị đăng xuất khỏi mọi thiết bị và cần đăng nhập lại.</p>
        <ChangePasswordForm loginPath="/admin-login" />
      </Panel>
    </AdminPage>
  );
}
