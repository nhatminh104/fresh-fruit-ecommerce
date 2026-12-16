import { Badge } from './AdminUI';

// Trạng thái bán của Sản phẩm: danh mục bị ẩn thì sản phẩm cũng ngừng bán dù bản thân đang bật (GLOSSARY: Danh mục).
export default function ProductStatusBadge({ product, category }) {
  if (product.isActive === false) return <Badge dot>Đã ẩn</Badge>;
  if (category?.isActive === false) return <Badge tone="warning" dot>Ngừng bán (danh mục ẩn)</Badge>;
  return <Badge tone="brand" dot>Đang bán</Badge>;
}
