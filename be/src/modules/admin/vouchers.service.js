import Voucher from '../vouchers/voucher.model.js';
import Order from '../orders/order.model.js';
import { ApiError } from '../../utils/ApiError.js';
import { assertObjectId, deleteUnused, findOr404, isEmpty, pickFilledFields, buildFieldUpdate } from './admin.helpers.js';

const WRITABLE = ['code', 'description', 'discountType', 'discountValue', 'minOrderValue', 'maxDiscount', 'startDate', 'endDate', 'usageLimit', 'perUserLimit', 'isPublic', 'isActive'];

export const listVouchers = () => Voucher.find().sort({ createdAt: -1 }).lean();
export const getVoucher = (voucherId) => findOr404(Voucher, voucherId, 'voucher');

// Luật nghiệp vụ nhiều trường của Voucher (kiểu dữ liệu từng field đã qua admin.validator.js),
// áp cho cả tạo mới và sửa (sửa: trên giá trị sau khi gộp với bản hiện có).
// checkDiscount=false khi sửa mà không đụng tới mức giảm: voucher cũ chưa đạt luật mới vẫn chỉnh được ngày/lượt.
function assertVoucherRules(voucher, { creating = false, checkDiscount = true } = {}) {
  const value = Number(voucher.discountValue);
  if (voucher.discountType === 'percent' && value > 100) throw new ApiError(400, 'Giảm theo phần trăm không được vượt quá 100%');
  if (checkDiscount) {
    if (!Number.isFinite(value) || value <= 0) throw new ApiError(400, 'Mức giảm phải lớn hơn 0');
    if (voucher.discountType === 'fixed' && !Number.isInteger(value)) throw new ApiError(400, 'Mức giảm số tiền cố định phải là số nguyên VND');
    if (voucher.discountType === 'fixed' && Number(voucher.minOrderValue || 0) < value) {
      throw new ApiError(400, 'Voucher giảm số tiền cố định cần đơn tối thiểu không nhỏ hơn mức giảm');
    }
  }
  if (voucher.startDate && voucher.endDate && new Date(voucher.endDate) < new Date(voucher.startDate)) {
    throw new ApiError(400, 'Ngày kết thúc phải sau ngày bắt đầu');
  }
  if (creating && voucher.endDate && new Date(voucher.endDate) < new Date()) throw new ApiError(400, 'Ngày kết thúc đã qua');
}

// Giảm tối đa chỉ có nghĩa với voucher phần trăm: voucher cố định thì bỏ trống field này.
const dropFixedCap = (payload, discountType) => (discountType === 'fixed' ? { ...payload, maxDiscount: null } : payload);

const DISCOUNT_FIELDS = ['discountType', 'discountValue', 'minOrderValue'];
const DISCOUNT_DEFAULTS = { minOrderValue: 0 };

export async function createVoucher(payload) {
  const data = pickFilledFields(dropFixedCap(payload, payload.discountType), WRITABLE);
  assertVoucherRules(data, { creating: true });
  return Voucher.create(data);
}

export async function updateVoucher(voucherId, payload) {
  const existing = await Voucher.findById(assertObjectId(voucherId, 'Mã voucher')).lean();
  if (!existing) throw new ApiError(404, 'Không tìm thấy voucher');
  // Form sửa luôn gửi lại các field mức giảm: chỉ kiểm tra luật mức giảm khi giá trị thật sự đổi.
  const discountChanged = DISCOUNT_FIELDS.some((field) => payload[field] !== undefined && String(payload[field]) !== String(existing[field] ?? DISCOUNT_DEFAULTS[field] ?? ''));
  assertVoucherRules({ ...existing, ...pickFilledFields(payload, [...DISCOUNT_FIELDS, 'startDate', 'endDate']) }, { checkDiscount: discountChanged });
  if (payload.usageLimit !== undefined && !isEmpty(payload.usageLimit) && Number(payload.usageLimit) < (existing.usedCount || 0)) {
    throw new ApiError(400, `Không thể giảm giới hạn xuống dưới số lượt đã dùng (${existing.usedCount})`);
  }
  const voucher = await Voucher.findByIdAndUpdate(existing._id, buildFieldUpdate(dropFixedCap(payload, payload.discountType ?? existing.discountType), WRITABLE), { new: true, runValidators: true });
  if (!voucher) throw new ApiError(404, 'Không tìm thấy voucher');
  return voucher;
}
// Voucher đã gắn với Đơn hàng (kể cả đơn đã hủy) thì chỉ tắt được, để còn đối soát Giảm giá voucher.
export const deleteVoucher = (voucherId) => deleteUnused(Voucher, voucherId, 'voucher', {
  references: [[Order, { voucher: voucherId }, 'Voucher đã được dùng trong đơn hàng nên không xóa được, hãy tắt voucher']]
});
