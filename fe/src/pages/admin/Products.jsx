import { Link } from 'react-router-dom';
import AdminDataPage from '../../components/admin/AdminDataPage';
import { deleteAction } from '../../components/admin/deleteActions';
import { Badge } from '../../components/admin/AdminUI';
import ProductStatusBadge from '../../components/admin/ProductStatusBadge';
import { SALE_STATUS, saleStatus } from '../../utils/saleStatus';
import ProductImage from '../../components/common/ProductImage';
import { formatCurrency } from '../../utils/formatCurrency';
import { DEFAULT_LOW_STOCK_AT } from '../../constants/businessRules';

const FILTERS = [
  {
    key: 'saleStatus',
    label: 'Trạng thái',
    valueOf: (item) => saleStatus(item),
    options: Object.entries(SALE_STATUS).map(([value, { label }]) => ({ value, label })),
  },
];

export default function Products() {
  return (
    <AdminDataPage
      title="Quản lý sản phẩm"
      description="Danh mục hàng hóa của cửa hàng"
      noun="sản phẩm"
      resource="products"
      createPath="/admin/products/new"
      viewPath={(item) => `/admin/products/${item._id}`}
      editPath={(item) => `/admin/products/${item._id}/edit`}
      searchFields={['name', 'slug']}
      filters={FILTERS}
      columns={[
        {
          key: 'name',
          label: 'Sản phẩm',
          render: (item) => (
            <div className="flex min-w-0 items-center gap-3">
              <ProductImage
                className="h-11 w-11 shrink-0 rounded-md border border-surface-border bg-surface-subtle"
                src={item.images?.[0] || item.image}
                alt=""
              />
              <div className="min-w-0">
                <p className="truncate font-semibold text-ink">{item.name}</p>
                <p className="truncate text-xs text-ink-muted">{item.unit}{item.origin ? ` · ${item.origin}` : ''}</p>
              </div>
            </div>
          ),
        },
        { key: 'category', label: 'Danh mục', className: 'text-ink-muted' },
        {
          key: 'price',
          label: 'Giá',
          align: 'right',
          render: (item) => (
            <span className="font-semibold">
              {formatCurrency(item.price)}
              {item.originalPrice > item.price && <span className="ml-1.5 text-xs font-normal text-ink-light line-through">{formatCurrency(item.originalPrice)}</span>}
            </span>
          ),
        },
        {
          key: 'stock',
          label: 'Tồn kho',
          align: 'right',
          render: (item) => {
            const low = item.stock <= (item.lowStockAt ?? DEFAULT_LOW_STOCK_AT);
            return (
              <Link to="/admin/inventory" className={`font-semibold ${item.stock === 0 ? 'text-sale' : low ? 'text-amber-800' : 'text-ink'} hover:underline`}>
                {item.stock}
              </Link>
            );
          },
        },
        {
          key: 'isActive',
          label: 'Trạng thái',
          render: (item) => (
            <span className="flex flex-wrap gap-1">
              <ProductStatusBadge product={item} category={item.category} />
              {item.isFeatured && <Badge tone="warning">Nổi bật</Badge>}
            </span>
          ),
        },
      ]}
      actions={[
        {
          label: 'Ẩn',
          hidden: (item) => item.isActive === false,
          run: (item, service) => service.updateAdmin('products', item._id, { isActive: false }),
        },
        {
          label: 'Hiện lại',
          hidden: (item) => item.isActive !== false,
          run: (item, service) => service.updateAdmin('products', item._id, { isActive: true }),
        },
        deleteAction('products'),
      ]}
    />
  );
}
