import { Link } from 'react-router-dom';
import EntityDetail, { InfoItem } from '../../components/admin/EntityDetail';
import { Badge, EmptyRow, Panel } from '../../components/admin/AdminUI';
import { table } from '../../components/admin/adminStyles';
import ProductStatusBadge from '../../components/admin/ProductStatusBadge';
import ProductImage from '../../components/common/ProductImage';
import { listAdmin } from '../../services/adminService';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDateTime } from '../../utils/formatDate';

const loadProducts = async (category) => (await listAdmin('products')).filter((product) => product.category?._id === category._id);

export default function CategoryDetail() {
  return (
    <EntityDetail resource="categories" loadRelated={loadProducts}>
      {(category, products) => (
        <>
          <Panel>
            <div className="flex flex-col gap-6 sm:flex-row">
              <ProductImage
                className="h-40 w-40 shrink-0 rounded-md border border-surface-border bg-surface-subtle"
                src={category.image}
                alt={category.name}
              />
              <div className="min-w-0 flex-1">
                <h2 className="break-words font-display text-xl font-bold text-ink">{category.name}</h2>
                <div className="mt-2">
                  {category.isActive === false ? <Badge dot>Đã ẩn</Badge> : <Badge tone="brand" dot>Đang hiển thị</Badge>}
                </div>
                <dl className="mt-5 grid gap-x-8 gap-y-5 sm:grid-cols-2">
                  <InfoItem label="Mô tả" className="whitespace-pre-line sm:col-span-2">
                    {category.description || 'Chưa có mô tả.'}
                  </InfoItem>
                  <InfoItem label="Slug">
                    <span className="font-mono text-xs">{category.slug}</span>
                  </InfoItem>
                  <InfoItem label="Ngày tạo">{formatDateTime(category.createdAt)}</InfoItem>
                </dl>
              </div>
            </div>
          </Panel>

          <Panel title={`Sản phẩm trong danh mục (${products.length})`} bodyClassName="">
            <div className={table.wrap}>
              <table className={`${table.table} min-w-[480px]`}>
                <thead>
                  <tr className={table.headRow}>
                    <th className={table.th}>Sản phẩm</th>
                    <th className={`${table.th} text-right`}>Giá</th>
                    <th className={`${table.th} text-right`}>Tồn kho</th>
                    <th className={table.th}>Trạng thái</th>
                  </tr>
                </thead>
                <tbody className={table.body}>
                  {products.length === 0 ? (
                    <EmptyRow colSpan={4}>Chưa có sản phẩm nào.</EmptyRow>
                  ) : (
                    products.map((product) => (
                      <tr className={table.row} key={product._id}>
                        <td className={table.td}>
                          <Link className="font-semibold text-brand-600 hover:underline" to={`/admin/products/${product._id}`}>
                            {product.name}
                          </Link>
                        </td>
                        <td className={`${table.td} text-right`}>{formatCurrency(product.price)}</td>
                        <td className={`${table.td} text-right`}>{product.stock}</td>
                        <td className={table.td}>
                          <ProductStatusBadge product={product} category={category} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      )}
    </EntityDetail>
  );
}
