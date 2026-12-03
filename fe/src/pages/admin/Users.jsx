import { Link } from 'react-router-dom';
import AdminDataPage from '../../components/admin/AdminDataPage';

const ROLE_LABELS = { customer: 'Khách hàng', admin: 'Admin' };
const STATUS_LABELS = { active: 'Hoạt động', inactive: 'Ngừng hoạt động', blocked: 'Đã khóa' };

export default function Users() {
  return (
    <AdminDataPage
      title="Quản lý người dùng"
      resource="users"
      searchFields={['fullName', 'email', 'phone']}
      filters={[
        { key: 'role', label: 'Vai trò', options: [{ value: 'customer', label: 'Khách hàng' }, { value: 'admin', label: 'Admin' }] },
        { key: 'status', label: 'Trạng thái', options: Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label })) },
      ]}
      columns={[
        {
          key: 'fullName',
          label: 'Họ tên',
          render: (item) => (
            <Link to={`/admin/users/${item._id}`} className="font-semibold text-brand-700 hover:text-brand-500">
              {item.fullName || item.email}
            </Link>
          ),
        },
        { key: 'email', label: 'Email' },
        { key: 'phone', label: 'Điện thoại' },
        { key: 'role', label: 'Vai trò', format: (value) => ROLE_LABELS[value] || value },
        { key: 'status', label: 'Trạng thái', format: (value) => STATUS_LABELS[value] || value },
      ]}
      actions={[
        {
          label: 'Khóa / Mở khóa',
          confirm: (item) =>
            `Đổi trạng thái tài khoản của ${item.fullName || item.email}?`,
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
