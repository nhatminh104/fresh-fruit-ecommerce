import { Link } from 'react-router-dom';
import EntityDetail, { InfoItem } from '../../components/admin/EntityDetail';
import { Badge, Panel } from '../../components/admin/AdminUI';
import { linkCls } from '../../components/admin/adminStyles';
import ProductImage from '../../components/common/ProductImage';
import { DEFAULT_LOW_STOCK_AT } from '../../constants/businessRules';
import { listAdmin } from '../../services/adminService';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDateTime } from '../../utils/formatDate';

// API chi tiết trả category là id (cho form sửa), nên lấy tên từ danh sách danh mục.
const loadCategory = async (product) => (await listAdmin('categories')).find((category) => category._id === product.category) || null;

export default function ProductDetail() {
  return (
    <EntityDetail resource="products" loadRelated={loadCategory}>
      {(product, category) => {
        const lowStockAt = product.lowStockAt ?? DEFAULT_LOW_STOCK_AT;
        const images = product.images?.length ? product.images : [undefined];
        return (
          <>
            <Panel>
              <div className="flex flex-col gap-6 md:flex-row">
                <div className="flex flex-wrap content-start gap-2 md:w-64 md:shrink-0">
                  {images.map((src, index) => (
                    <ProductImage
                      key={`${index}-${src}`}
                      src={src}
                      alt={index === 0 ? product.name : ''}
                      className={`rounded-md border border-surface-border bg-surface-subtle ${index === 0 ? 'h-64 w-64' : 'h-14 w-14'}`}
                    />
                  ))}
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="break-words font-display text-xl font-bold text-ink">{product.name}</h2>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {product.isActive === false ? <Badge dot>Đã ẩn</Badge> : <Badge tone="brand" dot>Đang bán</Badge>}
                    {product.isFeatured && <Badge tone="warning">Nổi bật</Badge>}
                    {category?.isActive === false && <Badge tone="danger">Danh mục đang ẩn</Badge>}
                  </div>
                  <p className="mt-4 text-2xl font-bold text-brand-700">
                    {formatCurrency(product.price)}
                    <span className="text-sm font-normal text-ink-muted"> / {product.unit}</span>
                    {product.originalPrice > product.price && (
                      <span className="ml-2 text-sm font-normal text-ink-light line-through">{formatCurrency(product.originalPrice)}</span>
                    )}
                  </p>
                  <dl className="mt-5 grid gap-x-8 gap-y-5 sm:grid-cols-2">
                    <InfoItem label="Danh mục">
                      {category ? (
                        <Link className="font-semibold text-brand-600 hover:underline" to={`/admin/categories/${category._id}`}>
                          {category.name}
                        </Link>
                      ) : (
                        '-'
                      )}
                    </InfoItem>
                    <InfoItem label="Xuất xứ">{product.origin || '-'}</InfoItem>
                    <InfoItem label="Tồn kho">
                      <span className={`font-semibold ${product.stock === 0 ? 'text-sale' : product.stock <= lowStockAt ? 'text-amber-800' : ''}`}>
                        {product.stock}
                      </span>
                      <span className="text-ink-muted"> (báo sắp hết khi ≤ {lowStockAt})</span>
                      <Link className={`${linkCls} ml-2`} to="/admin/inventory">
                        Điều chỉnh
                      </Link>
                    </InfoItem>
                    <InfoItem label="Đã bán">{product.soldCount || 0}</InfoItem>
                    <InfoItem label="Slug">
                      <span className="font-mono text-xs">{product.slug}</span>
                    </InfoItem>
                    <InfoItem label="Ngày tạo">{formatDateTime(product.createdAt)}</InfoItem>
                    <InfoItem label="Cập nhật lần cuối">{formatDateTime(product.updatedAt)}</InfoItem>
                  </dl>
                </div>
              </div>
            </Panel>
            <Panel title="Mô tả">
              <p className="whitespace-pre-line break-words text-sm text-ink">{product.description || 'Chưa có mô tả.'}</p>
            </Panel>
          </>
        );
      }}
    </EntityDetail>
  );
}
