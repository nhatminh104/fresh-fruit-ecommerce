import AdminDataPage from '../../components/admin/AdminDataPage';
import { deleteAction } from '../../components/admin/deleteActions';
import { Badge } from '../../components/admin/AdminUI';
import ProductImage from '../../components/common/ProductImage';

export default function Categories() {
  return (
    <AdminDataPage
      title="Quản lý danh mục"
      description="Nhóm sản phẩm hiển thị trên cửa hàng"
      noun="danh mục"
      resource="categories"
      createPath="/admin/categories/new"
      viewPath={(item) => `/admin/categories/${item._id}`}
      editPath={(item) => `/admin/categories/${item._id}/edit`}
      searchFields={['name', 'slug']}
      filters={[{ key: 'isActive', label: 'Trạng thái', options: [{ value: 'true', label: 'Đang hiển thị' }, { value: 'false', label: 'Đã ẩn' }] }]}
      columns={[
        {
          key: 'name',
          label: 'Danh mục',
          render: (item) => (
            <div className="flex min-w-0 items-center gap-3">
              <ProductImage className="h-10 w-10 shrink-0 rounded-md border border-surface-border bg-surface-subtle" src={item.image} alt="" />
              <div className="min-w-0">
                <p className="truncate font-semibold text-ink">{item.name}</p>
                {item.description && <p className="truncate text-xs text-ink-muted">{item.description}</p>}
              </div>
            </div>
          ),
        },
        { key: 'slug', label: 'Slug', className: 'font-mono text-xs text-ink-muted' },
        {
          key: 'isActive',
          label: 'Trạng thái',
          render: (item) => (item.isActive === false ? <Badge dot>Đã ẩn</Badge> : <Badge tone="brand" dot>Đang hiển thị</Badge>),
        },
      ]}
      actions={[
        {
          label: 'Ẩn',
          hidden: (item) => item.isActive === false,
          run: (item, service) => service.updateAdmin('categories', item._id, { isActive: false }),
        },
        {
          label: 'Hiện lại',
          hidden: (item) => item.isActive !== false,
          run: (item, service) => service.updateAdmin('categories', item._id, { isActive: true }),
        },
        deleteAction('categories'),
      ]}
    />
  );
}
