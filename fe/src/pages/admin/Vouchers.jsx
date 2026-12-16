import AdminDataPage from '../../components/admin/AdminDataPage';
import { deleteAction } from '../../components/admin/deleteActions';
import { Badge } from '../../components/admin/AdminUI';
import { formatCurrency } from '../../utils/formatCurrency';
import { voucherCap } from '../../utils/discount';
import { voucherState } from '../../utils/voucherState';

export default function Vouchers() {
  return (
    <AdminDataPage
      title="Quản lý voucher"
      description="Mã giảm giá áp dụng khi thanh toán"
      noun="voucher"
      resource="vouchers"
      createPath="/admin/vouchers/new"
      viewPath={(item) => `/admin/vouchers/${item._id}`}
      editPath={(item) => `/admin/vouchers/${item._id}/edit`}
      searchFields={['code', 'description']}
      filters={[
        { key: 'discountType', label: 'Loại giảm', options: [{ value: 'percent', label: 'Phần trăm' }, { value: 'fixed', label: 'Cố định' }] },
        { key: 'isActive', label: 'Bật/tắt', options: [{ value: 'true', label: 'Đang bật' }, { value: 'false', label: 'Đã tắt' }] },
      ]}
      columns={[
        {
          key: 'code',
          label: 'Mã',
          render: (item) => (
            <div className="min-w-0">
              <span className="rounded border border-dashed border-brand-300 bg-brand-50 px-2 py-0.5 font-mono text-xs font-bold text-brand-700">{item.code}</span>
              {item.isPublic === false && <span className="ml-1.5 text-[11px] font-semibold text-ink-muted">Mã riêng</span>}
              {item.description && <p className="mt-1 truncate text-xs text-ink-muted">{item.description}</p>}
            </div>
          ),
        },
        {
          key: 'discountValue',
          label: 'Giảm',
          render: (item) => (
            <span className="font-semibold">
              {item.discountType === 'percent' ? `${item.discountValue}%` : formatCurrency(item.discountValue)}
              {voucherCap(item) && <span className="block text-xs font-normal text-ink-muted">{voucherCap(item)}</span>}
            </span>
          ),
        },
        { key: 'minOrderValue', label: 'Đơn tối thiểu', render: (item) => (item.minOrderValue ? formatCurrency(item.minOrderValue) : '—'), className: 'text-ink-muted' },
        {
          key: 'usedCount',
          label: 'Đã dùng',
          render: (item) => (
            <span>
              <span className="font-semibold">{item.usedCount || 0}</span>
              <span className="text-ink-muted">{item.usageLimit ? ` / ${item.usageLimit}` : ''}</span>
              {item.perUserLimit ? <span className="block text-xs text-ink-muted">mỗi khách {item.perUserLimit} lần</span> : null}
            </span>
          ),
        },
        { key: 'endDate', label: 'Hết hạn', type: 'date', className: 'text-ink-muted' },
        {
          key: 'isActive',
          label: 'Trạng thái',
          render: (item) => {
            const s = voucherState(item);
            return <Badge tone={s.tone} dot>{s.label}</Badge>;
          },
        },
      ]}
      actions={[
        {
          label: 'Tắt',
          hidden: (item) => item.isActive === false,
          run: (item, service) => service.updateAdmin('vouchers', item._id, { isActive: false }),
        },
        {
          label: 'Bật lại',
          hidden: (item) => item.isActive !== false,
          run: (item, service) => service.updateAdmin('vouchers', item._id, { isActive: true }),
        },
        deleteAction('vouchers'),
      ]}
    />
  );
}
