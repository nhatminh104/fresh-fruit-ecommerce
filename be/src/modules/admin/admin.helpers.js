// Phần dùng chung của các service admin: kiểm tra id, chọn field được sửa, tìm-hoặc-404, điều kiện sắp hết hàng.
import mongoose from 'mongoose';
import { ApiError } from '../../utils/ApiError.js';

// Id phải là ObjectId hợp lệ, nếu không trả 400 "<label> không hợp lệ".
export const assertObjectId = (value, label = 'Id') => {
  if (!mongoose.isValidObjectId(value)) throw new ApiError(400, `${label} không hợp lệ`);
  return value;
};

// Field nhận null/'' để admin xóa trống giá trị tùy chọn (không áp dụng cho field bắt buộc).
const CLEARABLE = new Set(['originalPrice', 'description', 'origin', 'image', 'maxDiscount', 'usageLimit']);
export const isEmpty = (value) => value === null || value === '';

export const pick = (source, fields) => Object.fromEntries(
  fields
    .filter((field) => source[field] !== undefined && !(CLEARABLE.has(field) && isEmpty(source[field])))
    .map((field) => [field, source[field]])
);

// Update document: field rỗng trong CLEARABLE bị $unset thay vì bị bỏ qua.
export const toUpdate = (source, fields) => {
  const $set = pick(source, fields);
  const $unset = Object.fromEntries(fields.filter((field) => CLEARABLE.has(field) && isEmpty(source[field])).map((field) => [field, 1]));
  return { $set, ...(Object.keys($unset).length ? { $unset } : {}) };
};

export const findOr404 = async (Model, value, label) => {
  const item = await Model.findById(assertObjectId(value, `Mã ${label}`)).lean();
  if (!item) throw new ApiError(404, `Không tìm thấy ${label}`);
  return item;
};

// Sản phẩm đang bán có Tồn kho ≤ Ngưỡng sắp hết hàng. Dashboard và màn hình Tồn kho dùng chung điều kiện này.
export const LOW_STOCK_FILTER = { isActive: true, $expr: { $lte: ['$stock', { $ifNull: ['$lowStockAt', 5] }] } };

export const assertThreshold = (value) => {
  const threshold = Number(value);
  if (!Number.isInteger(threshold) || threshold < 0) throw new ApiError(400, 'Ngưỡng sắp hết hàng phải là số nguyên không âm');
  return threshold;
};
