import { Link } from 'react-router-dom';
import AdminDataPage from '../../components/admin/AdminDataPage';
import { Badge } from '../../components/admin/AdminUI';

const ROLE_LABELS = { customer: 'Khách hàng', admin: 'Admin' };
const STATUS = {
  active: { label: 'Hoạt động', tone: 'brand' },
  inactive: { label: 'Ngừng hoạt động', tone: 'neutral' },
  blocked: { label: 'Đã khóa', tone: 'danger' },
};

export default function Users() {
  return (
    <AdminDataPage
      title="Quản lý người dùng"
      description="Tài khoản khách hàng và quản trị viên"
      noun="tài khoản"
      resource="users"
      searchFields={['fullName', 'email', 'phone']}
      filters={[
        { key: 'role', label: 'Vai trò', options: [{ value: 'customer', label: 'Khách hàng' }, { value: 'admin', label: 'Admin' }] },
        { key: 'status', label: 'Trạng thái', options: Object.entries(STATUS).map(([value, s]) => ({ value, label: s.label })) },
      ]}
      columns={[
        {
          key: 'fullName',
          label: 'Người dùng',
          render: (item) => (
            <Link to={`/admin/users/${item._id}`} className="group flex min-w-0 items-center gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-50 text-sm font-bold text-brand-700">
                {(item.fullName || item.email || '?')[0].toUpperCase()}
              </span>
              <span className="min-w-0">
                <span className="block truncate font-semibold text-ink group-hover:text-brand-600">{item.fullName || item.email}</span>
                <span className="block truncate text-xs text-ink-muted">{item.email}</span>
              </span>
            </Link>
          ),
        },
        { key: 'phone', label: 'Điện thoại', className: 'text-ink-muted' },
        {
          key: 'role',
          label: 'Vai trò',
          render: (item) => <Badge tone={item.role === 'admin' ? 'violet' : 'neutral'}>{ROLE_LABELS[item.role] || item.role}</Badge>,
        },
        {
          key: 'status',
          label: 'Trạng thái',
          render: (item) => {
            const s = STATUS[item.status] || { label: item.status, tone: 'neutral' };
            return <Badge tone={s.tone} dot>{s.label}</Badge>;
          },
        },
        { key: 'createdAt', label: 'Ngày tạo', type: 'date', className: 'text-ink-muted' },
      ]}
      actions={[
        {
          label: 'Khóa / Mở khóa',
          confirm: (item) => `Đổi trạng thái tài khoản của ${item.fullName || item.email}?`,
          confirmLabel: 'Đổi trạng thái',
          run: (item, service) =>
            service.updateAdmin('users', item._id, {
              status: item.status === 'blocked' ? 'active' : 'blocked',
            }),
        },
        {
          label: 'Đổi vai trò',
          confirm: (item) =>
            `Đổi vai trò của ${item.fullName || item.email} sang ${item.role === 'admin' ? 'Khách hàng' : 'Admin'}?`,
          confirmLabel: 'Đổi vai trò',
          run: (item, service) =>
            service.updateAdmin('users', item._id, { role: item.role === 'admin' ? 'customer' : 'admin' }),
        },
      ]}
    />
  );
}
