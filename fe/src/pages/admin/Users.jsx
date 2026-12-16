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
      description="Khóa, mở khóa hoặc xóa tài khoản khách hàng vi phạm"
      noun="tài khoản"
      resource="users"
      viewPath={(item) => `/admin/users/${item._id}`}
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
      // Chỉ quản lý tài khoản Khách hàng: Khóa / Mở khóa / Xóa. Không đổi vai trò; danh sách không có chính mình.
      actions={[
        {
          label: 'Khóa',
          hidden: (item) => item.role !== 'customer' || item.status !== 'active',
          confirmTitle: 'Khóa tài khoản',
          confirm: (item) => `Khóa tài khoản của ${item.fullName || item.email}? Khách sẽ không đăng nhập và đặt hàng được cho tới khi mở khóa.`,
          confirmLabel: 'Khóa',
          danger: true,
          run: (item, service) => service.updateAdmin('users', item._id, { status: 'blocked' }),
        },
        {
          label: 'Mở khóa',
          variant: 'primary',
          // Mở lại mọi tài khoản không hoạt động (bị khóa, hoặc dữ liệu cũ `inactive`).
          hidden: (item) => item.role !== 'customer' || item.status === 'active',
          confirmTitle: 'Mở khóa tài khoản',
          confirm: (item) => `Mở khóa tài khoản của ${item.fullName || item.email}?`,
          confirmLabel: 'Mở khóa',
          run: (item, service) => service.updateAdmin('users', item._id, { status: 'active' }),
        },
        {
          label: 'Xóa',
          variant: 'danger',
          hidden: (item) => item.role !== 'customer',
          confirmTitle: 'Xóa tài khoản',
          confirm: (item) =>
            `Xóa tài khoản của ${item.fullName || item.email}? Tài khoản không đăng nhập được nữa và biến khỏi danh sách; đơn hàng, đánh giá vẫn được giữ lại. Không thể hoàn tác.`,
          confirmLabel: 'Xóa tài khoản',
          danger: true,
          run: (item, service) => service.deleteAdmin('users', item._id),
        },
      ]}
    />
  );
}
