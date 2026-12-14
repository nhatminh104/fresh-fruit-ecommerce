// Phần dùng chung của các service admin: kiểm tra id, field xóa trống được (CLEARABLE_FIELDS), chọn field được sửa,
// tìm-hoặc-404, ẩn bản ghi (deactivate), điều kiện sắp hết hàng.
import mongoose from 'mongoose';
import { ApiError } from '../../utils/ApiError.js';
import { DEFAULT_LOW_STOCK_AT } from '../../config/businessRules.js';
import { sellableFilter } from '../products/sellable.js';

// Id phải là ObjectId hợp lệ, nếu không trả 400 "<label> không hợp lệ".
export const assertObjectId = (value, label = 'Id') => {
  if (!mongoose.isValidObjectId(value)) throw new ApiError(400, `${label} không hợp lệ`);
  return value;
};

// Field tùy chọn trên form admin xóa trống được bằng null/'': validator giữ giá trị rỗng, service $unset field đó.
// Nguồn duy nhất: admin.validator.js bỏ qua giá trị rỗng của mọi field không có ở đây.
export const CLEARABLE_FIELDS = new Set(['originalPrice', 'description', 'image', 'phone', 'maxDiscount', 'usageLimit', 'perUserLimit']);
export const isEmpty = (value) => value === null || value === '';

// Lấy các field được phép ghi mà admin có gửi giá trị (bỏ field rỗng trong CLEARABLE_FIELDS: chúng được $unset).
export const pickFilledFields = (source, fields) => Object.fromEntries(
  fields
    .filter((field) => source[field] !== undefined && !(CLEARABLE_FIELDS.has(field) && isEmpty(source[field])))
    .map((field) => [field, source[field]])
);

// Update document: field rỗng trong CLEARABLE_FIELDS bị $unset thay vì bị bỏ qua.
export const buildFieldUpdate = (source, fields) => {
  const $set = pickFilledFields(source, fields);
  const $unset = Object.fromEntries(fields.filter((field) => CLEARABLE_FIELDS.has(field) && isEmpty(source[field])).map((field) => [field, 1]));
  return { $set, ...(Object.keys($unset).length ? { $unset } : {}) };
};

// Ẩn (isActive=false) không chạy lại luật/validator: bản ghi cũ chưa đạt luật mới vẫn phải ẩn được.
export const deactivate = async (Model, value, label) => {
  const item = await Model.findByIdAndUpdate(assertObjectId(value, `Mã ${label}`), { $set: { isActive: false } }, { new: true });
  if (!item) throw new ApiError(404, `Không tìm thấy ${label}`);
  return item;
};

export const findOr404 = async (Model, value, label) => {
  const item = await Model.findById(assertObjectId(value, `Mã ${label}`)).lean();
  if (!item) throw new ApiError(404, `Không tìm thấy ${label}`);
  return item;
};

// Sản phẩm đang bán có Tồn kho ≤ Ngưỡng sắp hết hàng. Dashboard và màn hình Tồn kho dùng chung điều kiện này.
// Sản phẩm sắp hết hàng: đang bán (kể cả danh mục đang bật, GLOSSARY: Danh mục) và Tồn kho ≤ ngưỡng.
export const lowStockFilter = () => sellableFilter({ $expr: { $lte: ['$stock', { $ifNull: ['$lowStockAt', DEFAULT_LOW_STOCK_AT] }] } });
