import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, KeyRound, Lock, Mail, Phone, Shield, Unlock, UserCog } from 'lucide-react';
import { AdminPage, Badge, Panel } from '../../components/admin/AdminUI';
import Loading from '../../components/common/Loading';
import ErrorMessage from '../../components/common/ErrorMessage';
import Button from '../../components/common/Button';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../contexts/ToastContext';
import api from '../../services/api';
import { setTemporaryPassword, updateAdmin } from '../../services/adminService';
import { getErrorMessage } from '../../utils/errorMessage';

const STATUS = {
  active: { label: 'Hoạt động', tone: 'brand' },
  inactive: { label: 'Ngừng hoạt động', tone: 'neutral' },
  blocked: { label: 'Đã khóa', tone: 'danger' },
};
const ROLE_LABEL = { customer: 'Khách hàng', admin: 'Quản trị viên' };
const CONFIRM = {
  status: { title: 'Đổi trạng thái tài khoản', label: 'Đổi trạng thái' },
  role: { title: 'Đổi vai trò', label: 'Đổi vai trò' },
  password: { title: 'Đặt mật khẩu tạm', label: 'Đặt mật khẩu tạm' },
};

function InfoItem({ label, children }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold text-ink-muted">{label}</dt>
      <dd className="mt-1 break-words text-sm text-ink">{children}</dd>
    </div>
  );
}

export default function UserDetail() {
  const { id } = useParams();
  const { user: currentUser } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [issuedPassword, setIssuedPassword] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const response = await api.get(`/admin/users/${id}`);
      setData(response.data.data);
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Không thể tải chi tiết người dùng.'));
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const isSelf = currentUser && String(currentUser._id) === String(id);

  const toggleStatus = async () => {
    setBusy(true);
    try {
      await updateAdmin('users', id, { status: data.status === 'blocked' ? 'active' : 'blocked' });
      toast.success('Đã cập nhật trạng thái tài khoản.');
      await load();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể cập nhật.'));
    } finally {
      setBusy(false);
      setPendingAction(null);
    }
  };

  const toggleRole = async () => {
    setBusy(true);
    try {
      await updateAdmin('users', id, { role: data.role === 'admin' ? 'customer' : 'admin' });
      toast.success('Đã cập nhật vai trò.');
      await load();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể cập nhật vai trò.'));
    } finally {
      setBusy(false);
      setPendingAction(null);
    }
  };

  const resetPassword = async () => {
    setBusy(true);
    try {
      const result = await setTemporaryPassword(id);
      setIssuedPassword(result.temporaryPassword);
      toast.success('Đã đặt mật khẩu tạm.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể đặt mật khẩu tạm.'));
    } finally {
      setBusy(false);
      setPendingAction(null);
    }
  };

  const copyPassword = async () => {
    try {
      await navigator.clipboard.writeText(issuedPassword);
      toast.success('Đã sao chép mật khẩu tạm.');
    } catch {
      toast.error('Không sao chép được, hãy chép thủ công.');
    }
  };

  const ACTIONS = { status: toggleStatus, role: toggleRole, password: resetPassword };
  const confirmPending = () => ACTIONS[pendingAction]?.();
  const confirmMessage = {
    status: `Đổi trạng thái tài khoản của ${data?.fullName || data?.email}?`,
    role: `Đổi vai trò của ${data?.fullName || data?.email} sang ${ROLE_LABEL[data?.role === 'admin' ? 'customer' : 'admin']}?`,
    password: `Tạo mật khẩu tạm cho ${data?.fullName || data?.email}? Mật khẩu cũ không dùng được nữa và khách bị đăng xuất khỏi mọi thiết bị.`,
  }[pendingAction];

  const status = data ? STATUS[data.status] || { label: data.status, tone: 'neutral' } : null;
  const blocked = data?.status === 'blocked';

  return (
    <AdminPage className="max-w-5xl">
      <Link
        to="/admin/users"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-muted transition-colors hover:text-brand-600"
      >
        <ArrowLeft size={16} aria-hidden="true" /> Quay lại danh sách người dùng
      </Link>

      {error ? (
        <div className="flex flex-wrap items-center gap-3">
          <ErrorMessage message={error} />
          <Button type="button" variant="secondary" size="sm" onClick={load}>
            Thử lại
          </Button>
        </div>
      ) : !data ? (
        <Loading />
      ) : (
        <>
          <Panel>
            <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
              <div className="flex min-w-0 items-center gap-4">
                <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-brand-50 font-display text-2xl font-bold text-brand-700">
                  {(data.fullName || data.email || '?')[0].toUpperCase()}
                </span>
                <div className="min-w-0">
                  <h2 className="truncate font-display text-xl font-bold text-ink">{data.fullName || 'Chưa đặt tên'}</h2>
                  <div className="mt-1 flex flex-col gap-1 text-sm text-ink-muted sm:flex-row sm:flex-wrap sm:gap-x-4">
                    <span className="inline-flex min-w-0 items-center gap-1.5">
                      <Mail size={14} className="shrink-0 text-ink-light" aria-hidden="true" />
                      <span className="truncate">{data.email}</span>
                    </span>
                    {data.phone && (
                      <span className="inline-flex items-center gap-1.5">
                        <Phone size={14} className="shrink-0 text-ink-light" aria-hidden="true" /> {data.phone}
                      </span>
                    )}
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <Badge tone={data.role === 'admin' ? 'violet' : 'neutral'}>
                      <Shield size={11} aria-hidden="true" /> {ROLE_LABEL[data.role] || data.role}
                    </Badge>
                    <Badge tone={status.tone} dot>
                      {status.label}
                    </Badge>
                    <Badge tone="neutral">
                      <CalendarDays size={11} aria-hidden="true" /> Tham gia {new Date(data.createdAt).toLocaleDateString('vi-VN')}
                    </Badge>
                  </div>
                </div>
              </div>

              {!isSelf && (
                <div className="flex flex-col gap-2 sm:flex-row md:shrink-0">
                  <Button
                    type="button"
                    variant={blocked ? 'primary' : 'secondary'}
                    size="sm"
                    icon={blocked ? Unlock : Lock}
                    disabled={busy}
                    onClick={() => setPendingAction('status')}
                  >
                    {blocked ? 'Mở khóa tài khoản' : 'Khóa tài khoản'}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    icon={UserCog}
                    disabled={busy}
                    onClick={() => setPendingAction('role')}
                  >
                    Đổi vai trò → {ROLE_LABEL[data.role === 'admin' ? 'customer' : 'admin']}
                  </Button>
                  {data.role === 'customer' && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      icon={KeyRound}
                      disabled={busy}
                      onClick={() => setPendingAction('password')}
                    >
                      Đặt mật khẩu tạm
                    </Button>
                  )}
                </div>
              )}
            </div>
            {isSelf && (
              <p className="mt-5 rounded-md bg-surface-subtle px-3 py-2 text-xs text-ink-muted">
                Bạn không thể tự thay đổi vai trò hoặc trạng thái tài khoản của chính mình.
              </p>
            )}
            {issuedPassword && (
              <div role="status" className="mt-5 rounded-md border border-accent/50 bg-accent-light p-4 text-sm text-ink">
                <p className="font-semibold">Mật khẩu tạm (chỉ hiển thị một lần)</p>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <code className="rounded bg-white px-3 py-1.5 font-mono text-base tracking-wider">{issuedPassword}</code>
                  <Button type="button" variant="secondary" size="sm" onClick={copyPassword}>
                    Sao chép
                  </Button>
                </div>
                <p className="mt-2 text-ink-muted">Báo mật khẩu này cho khách và nhắc khách đổi mật khẩu sau khi đăng nhập.</p>
              </div>
            )}
          </Panel>

          <Panel title="Thông tin tài khoản" subtitle="Dữ liệu hồ sơ hiện tại của người dùng">
            <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
              <InfoItem label="Họ tên">{data.fullName || '-'}</InfoItem>
              <InfoItem label="Email">{data.email}</InfoItem>
              <InfoItem label="Điện thoại">{data.phone || '-'}</InfoItem>
              <InfoItem label="Vai trò">{ROLE_LABEL[data.role] || data.role}</InfoItem>
              <InfoItem label="Trạng thái">{status.label}</InfoItem>
              <InfoItem label="Ngày tạo">{new Date(data.createdAt).toLocaleString('vi-VN')}</InfoItem>
              {data.updatedAt && (
                <InfoItem label="Cập nhật lần cuối">{new Date(data.updatedAt).toLocaleString('vi-VN')}</InfoItem>
              )}
            </dl>
          </Panel>
        </>
      )}

      <ConfirmDialog
        open={Boolean(pendingAction)}
        onClose={() => setPendingAction(null)}
        onConfirm={confirmPending}
        title={CONFIRM[pendingAction]?.title}
        message={confirmMessage}
        confirmLabel={CONFIRM[pendingAction]?.label}
        danger={pendingAction === 'status' && data?.status !== 'blocked'}
      />
    </AdminPage>
  );
}
