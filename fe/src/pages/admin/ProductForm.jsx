import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import EntityForm from '../../components/admin/EntityForm';
import { listAdmin } from '../../services/adminService';

const toNumber = (value) =>
  value === '' || value === undefined || value === null ? undefined : Number(value);
// Field tùy chọn: để trống nghĩa là xóa giá trị (gửi null để backend $unset).
const toOptionalNumber = (value) =>
  value === '' || value === undefined || value === null ? null : Number(value);

export default function ProductForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    listAdmin('categories')
      .then((data) => setCategories(Array.isArray(data) ? data : []))
      .catch(() => {});
  }, []);

  const fields = [
    { key: 'name', label: 'Tên sản phẩm', required: true },
    {
      key: 'slug',
      label: 'Slug',
      required: true,
      placeholder: 'tao-envy-new-zealand',
      helpText: 'Chữ thường, gạch ngang, không dấu.',
    },
    {
      key: 'category',
      label: 'Danh mục',
      type: 'select',
      required: true,
      options: categories.map((c) => ({ value: c._id, label: c.name })),
    },
    { key: 'price', label: 'Giá bán (VND)', type: 'number', required: true },
    { key: 'originalPrice', label: 'Giá gốc (VND)', type: 'number' },
    { key: 'unit', label: 'Đơn vị', required: true, placeholder: 'VD: kg, hộp 500g' },
    { key: 'origin', label: 'Xuất xứ', required: true },
    // Tồn kho chỉ nhập khi tạo mới; sau đó điều chỉnh ở màn hình Tồn kho.
    ...(isEdit
      ? []
      : [
          { key: 'stock', label: 'Tồn kho ban đầu', type: 'number', required: true },
          { key: 'lowStockAt', label: 'Ngưỡng sắp hết hàng', type: 'number' },
        ]),
    {
      key: 'images',
      label: 'Hình ảnh (URL, cách nhau bởi dấu phẩy — ảnh đầu tiên làm ảnh chính)',
      type: 'images',
      toForm: (value) => (Array.isArray(value) ? value.join(', ') : value || ''),
    },
    { key: 'description', label: 'Mô tả', type: 'textarea' },
    { key: 'isFeatured', label: 'Sản phẩm nổi bật', type: 'checkbox' },
    { key: 'isActive', label: 'Đang kinh doanh', type: 'checkbox' },
  ];

  const toPayload = (form) => ({
    ...form,
    price: toNumber(form.price),
    originalPrice: toOptionalNumber(form.originalPrice),
    ...(isEdit ? {} : { stock: toNumber(form.stock), lowStockAt: toNumber(form.lowStockAt) }),
    images: String(form.images || '')
      .split(',')
      .map((url) => url.trim())
      .filter(Boolean),
    isFeatured: Boolean(form.isFeatured),
    isActive: form.isActive === undefined ? true : Boolean(form.isActive),
  });

  return (
    <EntityForm
      title="Sản phẩm"
      resource="products"
      fields={fields}
      initial={{ unit: 'kg', stock: '0', lowStockAt: '5', isActive: true, isFeatured: false }}
      toPayload={toPayload}
    />
  );
}
