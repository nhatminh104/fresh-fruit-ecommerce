import EntityForm from '../../components/admin/EntityForm';

const toNumber = (value) =>
  value === '' || value === undefined || value === null ? undefined : Number(value);
// Field tùy chọn: để trống nghĩa là xóa giá trị (gửi null để backend $unset).
const toOptionalNumber = (value) =>
  value === '' || value === undefined || value === null ? null : Number(value);

const VN_OFFSET = '+07:00';
const toVietnamDate = (value) =>
  value ? new Date(value).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }) : '';

const fields = [
  { key: 'code', section: 'Thông tin mã',
    label: 'Mã voucher',
    required: true,
    placeholder: 'Vd: TET2026',
    helpText: 'Chữ hoa, số, gạch dưới và gạch ngang.',
  },
  { key: 'description', section: 'Thông tin mã', label: 'Mô tả', type: 'textarea' },
  {
    key: 'discountType',
    label: 'Loại giảm giá',
    type: 'select',
    required: true,
    options: [
      { value: 'percent', label: 'Phần trăm (%)' },
      { value: 'fixed', label: 'Số tiền cố định (VND)' },
    ],
  },
  { key: 'discountValue', section: 'Giá trị giảm', label: 'Giá trị giảm', type: 'number', required: true },
  {
    key: 'minOrderValue', section: 'Điều kiện áp dụng', label: 'Đơn tối thiểu (VND)', type: 'number', step: 1,
    helpText: 'Với voucher giảm số tiền cố định, đơn tối thiểu phải lớn hơn hoặc bằng mức giảm.',
  },
  // Backend chỉ nhận ≥ 1 hoặc bỏ trống (0 sẽ làm voucher không giảm được gì).
  { key: 'maxDiscount', section: 'Điều kiện áp dụng', label: 'Giảm tối đa (VND)', type: 'number', step: 1, min: 1, helpText: 'Chỉ áp dụng cho voucher phần trăm. Bỏ trống = không giới hạn.' },
  {
    key: 'startDate', section: 'Thời gian & lượt dùng',
    label: 'Ngày bắt đầu',
    type: 'date',
    required: true,
    toForm: toVietnamDate,
  },
  {
    key: 'endDate', section: 'Thời gian & lượt dùng',
    label: 'Ngày kết thúc',
    type: 'date',
    required: true,
    helpText: 'Voucher dùng được đến hết ngày này (giờ Việt Nam).',
    toForm: toVietnamDate,
  },
  { key: 'usageLimit', section: 'Thời gian & lượt dùng', label: 'Giới hạn lượt dùng', type: 'number', helpText: 'Tổng lượt cho cả cửa hàng. Để trống là không giới hạn.' },
  {
    key: 'perUserLimit', section: 'Thời gian & lượt dùng', label: 'Số lần mỗi khách được dùng', type: 'number',
    helpText: 'Để trống là không giới hạn theo khách. Điền 1 cho voucher chỉ dùng một lần (vd: chào mừng khách mới). Đếm theo đơn chưa hủy.',
  },
  { key: 'isActive', section: 'Trạng thái', label: 'Đang áp dụng', type: 'checkbox', helpText: 'Tắt để khách không dùng được mã này.' },
  {
    key: 'isPublic', section: 'Trạng thái', label: 'Hiện ở trang Voucher', type: 'checkbox',
    helpText: 'Tắt để làm mã riêng: không hiện công khai, chỉ ai có mã mới dùng được. Khách chưa đăng nhập không bao giờ thấy mã.',
  },
];

const toPayload = (form) => ({
  ...form,
  code: String(form.code || '')
    .trim()
    .toUpperCase(),
  discountValue: toNumber(form.discountValue),
  minOrderValue: toNumber(form.minOrderValue) ?? 0,
  maxDiscount: toOptionalNumber(form.maxDiscount),
  usageLimit: toOptionalNumber(form.usageLimit),
  perUserLimit: toOptionalNumber(form.perUserLimit),
  startDate: form.startDate ? new Date(`${form.startDate}T00:00:00${VN_OFFSET}`).toISOString() : undefined,
  endDate: form.endDate ? new Date(`${form.endDate}T23:59:59.999${VN_OFFSET}`).toISOString() : undefined,
  isActive: form.isActive === undefined ? true : Boolean(form.isActive),
  isPublic: form.isPublic === undefined ? true : Boolean(form.isPublic),
});

export default function VoucherForm() {
  return (
    <EntityForm
      title="Voucher"
      resource="vouchers"
      fields={fields}
      initial={{ discountType: 'percent', minOrderValue: '0', isActive: true, isPublic: true }}
      toPayload={toPayload}
    />
  );
}
