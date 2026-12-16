// Kiểm tra dữ liệu gửi lên các route admin trước khi vào service (như *.validator.js của các module khác).
import { CLEARABLE_FIELDS, assertObjectId, isEmpty } from './admin.helpers.js';
import { ADMIN_ORDER_TARGETS } from '../../config/businessRules.js';
const reject = (res, message) => res.status(400).json({ success: false, message });

// Kiểm tra id trên URL trước dữ liệu gửi lên, để id sai luôn trả "<label> không hợp lệ" như khi service tự kiểm tra.
export const validId = (label, param = 'id') => (req, res, next) => {
  assertObjectId(req.params[param], label);
  next();
};

export const orderStatusValidator = (req, res, next) => {
  if (!ADMIN_ORDER_TARGETS.includes(req.body?.status)) return reject(res, 'Trạng thái đơn hàng không hợp lệ');
  next();
};

// Nhận true/false hoặc chuỗi "true"/"false" (form), chuẩn hóa về boolean.
export const reviewVisibilityValidator = (req, res, next) => {
  const value = req.body?.isHidden;
  if (value === true || value === 'true') req.body.isHidden = true;
  else if (value === false || value === 'false') req.body.isHidden = false;
  else return reject(res, 'Trạng thái ẩn phải là true hoặc false');
  next();
};

// ── Validator tạo/sửa catalog, voucher, người dùng ──
// Chặn sớm dữ liệu sai kiểu với thông báo tiếng Việt rõ ràng; luật nghiệp vụ nhiều trường (giá gốc ≥ giá bán,
// voucher cố định cần đơn tối thiểu…) vẫn nằm ở service. Field lạ được bỏ qua (service chỉ ghi field cho phép).
const OBJECT_ID = /^[a-f\d]{24}$/i;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const VOUCHER_CODE = /^[A-Za-z0-9_-]+$/;

// Mỗi rule: { label, required, check(value) -> lỗi | undefined, normalize(value) -> giá trị chuẩn }.
// Giá trị rỗng (null/'') của field không bắt buộc: giữ nếu field nằm trong CLEARABLE_FIELDS (service $unset), còn lại bỏ qua.
const text = (label, { required = false, max = 2000, pattern } = {}) => ({
  label, required,
  check: (v) => (typeof v !== 'string' ? 'phải là chuỗi' : v.trim().length > max ? `tối đa ${max} ký tự` : pattern && !pattern.test(v.trim()) ? 'không đúng định dạng' : undefined),
  normalize: (v) => v.trim()
});
// Số (nhận cả chuỗi số từ form); wholeOnly: phải là số nguyên.
const numeric = (label, { required = false, min = 0, wholeOnly = false } = {}) => ({
  label, required,
  check: (v) => {
    const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
    if (typeof n !== 'number' || !Number.isFinite(n)) return wholeOnly ? 'phải là số nguyên' : 'phải là số';
    if (wholeOnly && !Number.isInteger(n)) return 'phải là số nguyên';
    return n < min ? `phải ≥ ${min}` : undefined;
  },
  normalize: (v) => Number(v)
});
const integer = (label, options = {}) => numeric(label, { ...options, wholeOnly: true });
const bool = (label) => ({
  label,
  check: (v) => ([true, false, 'true', 'false'].includes(v) ? undefined : 'phải là true hoặc false'),
  normalize: (v) => v === true || v === 'true'
});
const oneOf = (label, values, { required = false } = {}) => ({
  label, required,
  check: (v) => (values.includes(v) ? undefined : 'không hợp lệ')
});
const objectId = (label, { required = false } = {}) => ({
  label, required,
  check: (v) => (typeof v === 'string' && OBJECT_ID.test(v) ? undefined : 'không hợp lệ')
});
const date = (label, { required = false } = {}) => ({
  label, required,
  check: (v) => ((typeof v === 'string' || typeof v === 'number') && !Number.isNaN(new Date(v).getTime()) ? undefined : 'không phải ngày hợp lệ')
});
const stringList = (label) => ({
  label,
  check: (v) => (Array.isArray(v) && v.every((item) => typeof item === 'string') ? undefined : 'phải là danh sách chuỗi')
});

const ruleError = (rule, value) => {
  const error = rule.check(value);
  return error && `${rule.label} ${error}`;
};

// partial=true (PATCH): không bắt buộc field nào, chỉ kiểm tra field được gửi.
function bodyValidator(schema, { partial = false } = {}) {
  return (req, res, next) => {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) return reject(res, 'Dữ liệu gửi lên không hợp lệ');
    for (const [field, rule] of Object.entries(schema)) {
      const value = body[field];
      if (value === undefined || isEmpty(value)) {
        if (rule.required && (!partial || value !== undefined)) return reject(res, `Vui lòng nhập ${rule.label.toLowerCase()}`);
        if (value !== undefined && !CLEARABLE_FIELDS.has(field)) delete body[field];
        continue;
      }
      const error = ruleError(rule, value);
      if (error) return reject(res, error);
      if (rule.normalize) body[field] = rule.normalize(value);
    }
    next();
  };
}

// adjustment: số nguyên (âm = xuất kho, bỏ trống = 0); lowStockAt: số nguyên không âm. Phải có ít nhất một thay đổi.
const ADJUSTMENT = integer('Lượng điều chỉnh', { min: -Infinity });
const LOW_STOCK_AT = integer('Ngưỡng sắp hết hàng');
export const stockAdjustmentValidator = (req, res, next) => {
  const { adjustment, lowStockAt } = req.body || {};
  const delta = adjustment === undefined || isEmpty(adjustment) ? 0 : adjustment;
  const error = ruleError(ADJUSTMENT, delta) || (lowStockAt !== undefined && ruleError(LOW_STOCK_AT, lowStockAt));
  if (error) return reject(res, error);
  if (Number(delta) === 0 && lowStockAt === undefined) return reject(res, 'Không có thay đổi tồn kho');
  req.body = { adjustment: Number(delta), ...(lowStockAt !== undefined ? { lowStockAt: Number(lowStockAt) } : {}) };
  next();
};

const PRODUCT_SCHEMA = {
  name: text('Tên sản phẩm', { required: true, max: 160 }),
  slug: text('Slug', { required: true, max: 160, pattern: SLUG }),
  description: text('Mô tả'),
  category: objectId('Danh mục', { required: true }),
  price: integer('Giá bán', { required: true }),
  originalPrice: integer('Giá gốc'),
  unit: text('Đơn vị tính', { required: true, max: 40 }),
  origin: text('Xuất xứ', { required: true, max: 120 }),
  images: stringList('Ảnh'),
  stock: integer('Tồn kho'),
  lowStockAt: LOW_STOCK_AT,
  isFeatured: bool('Nổi bật'),
  isActive: bool('Trạng thái bán')
};
export const productCreateValidator = bodyValidator(PRODUCT_SCHEMA);
export const productUpdateValidator = bodyValidator(PRODUCT_SCHEMA, { partial: true });

const CATEGORY_SCHEMA = {
  name: text('Tên danh mục', { required: true, max: 120 }),
  slug: text('Slug', { required: true, max: 120, pattern: SLUG }),
  description: text('Mô tả'),
  image: text('Ảnh', { max: 500 }),
  isActive: bool('Trạng thái')
};
export const categoryCreateValidator = bodyValidator(CATEGORY_SCHEMA);
export const categoryUpdateValidator = bodyValidator(CATEGORY_SCHEMA, { partial: true });

const VOUCHER_SCHEMA = {
  code: text('Mã voucher', { required: true, max: 40, pattern: VOUCHER_CODE }),
  description: text('Mô tả', { max: 500 }),
  discountType: oneOf('Loại giảm giá', ['percent', 'fixed'], { required: true }),
  discountValue: numeric('Giá trị giảm', { required: true }),
  minOrderValue: integer('Đơn tối thiểu'),
  // Bỏ trống = không giới hạn; 0 không có nghĩa (trước đây bị hiểu nhầm là không giới hạn) nên phải ≥ 1.
  maxDiscount: integer('Giảm tối đa', { min: 1 }),
  startDate: date('Ngày bắt đầu', { required: true }),
  endDate: date('Ngày kết thúc', { required: true }),
  usageLimit: integer('Giới hạn lượt dùng', { min: 1 }),
  perUserLimit: integer('Số lần mỗi khách được dùng', { min: 1 }),
  isPublic: bool('Hiện công khai'),
  isActive: bool('Trạng thái')
};
export const voucherCreateValidator = bodyValidator(VOUCHER_SCHEMA);
export const voucherUpdateValidator = bodyValidator(VOUCHER_SCHEMA, { partial: true });

// Admin chỉ Khóa / Mở khóa qua PATCH; xóa tài khoản đi qua DELETE, mật khẩu tạm qua endpoint riêng.
const userStatusValidator = bodyValidator({
  status: oneOf('Trạng thái tài khoản', ['active', 'blocked'], { required: true })
});
// Vai trò và hồ sơ khách không sửa được qua API quản trị (GLOSSARY: Admin): từ chối rõ ràng thay vì lặng lẽ bỏ qua.
export const userUpdateValidator = (req, res, next) => {
  if (req.body?.role !== undefined) return reject(res, 'Không thể đổi vai trò tài khoản');
  if (req.body?.fullName !== undefined || req.body?.phone !== undefined) return reject(res, 'Admin không sửa hồ sơ của khách hàng');
  return userStatusValidator(req, res, next);
};
