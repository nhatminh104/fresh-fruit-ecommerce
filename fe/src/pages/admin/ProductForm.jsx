import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import EntityForm from '../../components/admin/EntityForm';
import ErrorMessage from '../../components/common/ErrorMessage';
import { listAdmin } from '../../services/adminService';
import { DEFAULT_LOW_STOCK_AT } from '../../constants/businessRules';
import { getErrorMessage } from '../../utils/errorMessage';

const toNumber = (value) =>
  value === '' || value === undefined || value === null ? undefined : Number(value);
// Field tùy chọn: để trống nghĩa là xóa giá trị (gửi null để backend $unset).
const toOptionalNumber = (value) =>
  value === '' || value === undefined || value === null ? null : Number(value);

export default function ProductForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const [categories, setCategories] = useState([]);
  const [categoriesError, setCategoriesError] = useState('');
  // Danh mục hiện tại của sản phẩm đang sửa (lấy khi EntityForm nạp dữ liệu), để giữ lựa chọn nếu danh mục đó đã ẩn.
  const [currentCategory, setCurrentCategory] = useState(null);

  // Không nuốt lỗi: select rỗng mà trường bắt buộc sẽ chặn Lưu không rõ lý do.
  const loadCategories = useCallback(() => {
    setCategoriesError('');
    listAdmin('categories')
      .then((data) => setCategories(Array.isArray(data) ? data : []))
      .catch((error) => setCategoriesError(getErrorMessage(error, 'Không tải được danh sách danh mục.')));
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  // Chỉ cho chọn danh mục đang hiển thị (backend từ chối gán vào danh mục đã ẩn);
  // riêng danh mục đã ẩn mà sản phẩm đang nằm trong thì vẫn giữ để form hiện đúng giá trị (giữ nguyên thì backend cho lưu).
  const categoryOptions = categories
    .filter((c) => c.isActive !== false || String(c._id) === String(currentCategory))
    .map((c) => ({ value: c._id, label: c.isActive === false ? `${c.name} (đã ẩn)` : c.name }));
  const inHiddenCategory = categories.some((c) => c.isActive === false && String(c._id) === String(currentCategory));

  const fields = [
    { key: 'name', section: 'Thông tin chung', label: 'Tên sản phẩm', required: true },
    {
      key: 'slug',
      section: 'Thông tin chung',
      label: 'Slug',
      required: true,
      placeholder: 'tao-envy-new-zealand',
      helpText: 'Chữ thường, gạch ngang, không dấu.',
    },
    {
      key: 'category',
      section: 'Thông tin chung',
      label: 'Danh mục',
      type: 'select',
      required: true,
      options: categoryOptions,
      toForm: (value) => {
        const categoryId = value?._id || value || '';
        setCurrentCategory(categoryId);
        return categoryId;
      },
      helpText: inHiddenCategory ? 'Danh mục này đang ẩn nên sản phẩm không hiện ở cửa hàng; chọn danh mục đang hiển thị để bán lại.' : undefined,
    },
    { key: 'unit', section: 'Thông tin chung', label: 'Đơn vị', required: true, placeholder: 'VD: kg, hộp 500g' },
    { key: 'origin', section: 'Thông tin chung', label: 'Xuất xứ', required: true },
    { key: 'price', section: 'Giá & tồn kho', label: 'Giá bán (VND)', type: 'number', step: 1, required: true },
    { key: 'originalPrice', section: 'Giá & tồn kho', label: 'Giá gốc (VND)', type: 'number', step: 1, helpText: 'Lớn hơn giá bán để hiện giá gạch ngang.' },
    // Tồn kho chỉ nhập khi tạo mới; sau đó điều chỉnh ở màn hình Tồn kho.
    ...(isEdit
      ? []
      : [
          { key: 'stock', section: 'Giá & tồn kho', label: 'Tồn kho ban đầu', type: 'number', required: true },
          { key: 'lowStockAt', section: 'Giá & tồn kho', label: 'Ngưỡng sắp hết hàng', type: 'number', step: 1 },
        ]),
    {
      key: 'images',
      section: 'Hình ảnh & mô tả',
      label: 'Hình ảnh',
      helpText: 'Ảnh đầu tiên là ảnh chính.',
      type: 'images',
      toForm: (value) => (Array.isArray(value) ? value : []),
    },
    { key: 'description', section: 'Hình ảnh & mô tả', label: 'Mô tả', type: 'textarea' },
    { key: 'isFeatured', section: 'Hiển thị', label: 'Sản phẩm nổi bật', type: 'checkbox', helpText: 'Hiện ở mục nổi bật trên trang chủ.' },
    { key: 'isActive', section: 'Hiển thị', label: 'Đang kinh doanh', type: 'checkbox', helpText: 'Tắt để ẩn sản phẩm khỏi cửa hàng.' },
  ];

  const toPayload = (form) => ({
    ...form,
    price: toNumber(form.price),
    originalPrice: toOptionalNumber(form.originalPrice),
    ...(isEdit ? {} : { stock: toNumber(form.stock), lowStockAt: toNumber(form.lowStockAt) }),
    images: Array.isArray(form.images) ? form.images : [],
    isFeatured: Boolean(form.isFeatured),
    isActive: form.isActive === undefined ? true : Boolean(form.isActive),
  });

  return (
    <EntityForm
      title="Sản phẩm"
      resource="products"
      fields={fields}
      initial={{ unit: 'kg', stock: '0', lowStockAt: String(DEFAULT_LOW_STOCK_AT), isActive: true, isFeatured: false }}
      toPayload={toPayload}
      notice={categoriesError ? <ErrorMessage message={categoriesError} onRetry={loadCategories} /> : null}
    />
  );
}
