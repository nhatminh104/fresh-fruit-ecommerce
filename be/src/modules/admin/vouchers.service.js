import Voucher from '../vouchers/voucher.model.js';
import { ApiError } from '../../utils/ApiError.js';
import { assertObjectId, findOr404, isEmpty, pick, toUpdate } from './admin.helpers.js';

export const listVouchers = () => Voucher.find().sort({ createdAt: -1 }).lean();
export const getVoucher = (voucherId) => findOr404(Voucher, voucherId, 'voucher');
export async function createVoucher(payload) { return Voucher.create(pick(payload, ['code', 'description', 'discountType', 'discountValue', 'minOrderValue', 'maxDiscount', 'startDate', 'endDate', 'usageLimit', 'isActive'])); }
// Validator của schema dựa vào this.startDate / this.discountType nên không chạy đúng khi update;
// kiểm tra lại trên dữ liệu sau khi gộp.
function assertVoucherRules(voucher) {
  if (voucher.startDate && voucher.endDate && new Date(voucher.endDate) < new Date(voucher.startDate)) {
    throw new ApiError(400, 'Ngày kết thúc phải sau ngày bắt đầu');
  }
  if (voucher.discountType === 'percent' && Number(voucher.discountValue) > 100) {
    throw new ApiError(400, 'Giảm theo phần trăm không được vượt quá 100%');
  }
}

export async function updateVoucher(voucherId, payload) {
  const existing = await Voucher.findById(assertObjectId(voucherId, 'Mã voucher')).lean();
  if (!existing) throw new ApiError(404, 'Không tìm thấy voucher');
  assertVoucherRules({ ...existing, ...pick(payload, ['discountType', 'discountValue', 'startDate', 'endDate']) });
  if (payload.usageLimit !== undefined && !isEmpty(payload.usageLimit)) {
    const limit = Number(payload.usageLimit);
    if (!Number.isInteger(limit) || limit < 1) throw new ApiError(400, 'Giới hạn lượt dùng phải là số nguyên >= 1');
    if (limit < (existing.usedCount || 0)) throw new ApiError(400, `Không thể giảm giới hạn xuống dưới số lượt đã dùng (${existing.usedCount})`);
  }
  const voucher = await Voucher.findByIdAndUpdate(assertObjectId(voucherId, 'Mã voucher'), toUpdate(payload, ['code', 'description', 'discountType', 'discountValue', 'minOrderValue', 'maxDiscount', 'startDate', 'endDate', 'usageLimit', 'isActive']), { new: true, runValidators: true });
  if (!voucher) throw new ApiError(404, 'Không tìm thấy voucher');
  return voucher;
}
export async function archiveVoucher(voucherId) { return updateVoucher(voucherId, { isActive: false }); }
