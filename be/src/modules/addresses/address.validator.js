import { ApiError } from '../../utils/ApiError.js';
import { isKnownProvince, isWardOfProvince } from '../../data/vnAdministrativeUnits.js';

const PHONE_PATTERN = /^[0-9+\-\s]{8,15}$/;
// Địa giới 2 cấp: Tỉnh/Thành phố -> Phường/Xã. Quận/Huyện không còn nhận (chỉ còn ở địa chỉ lưu trước khi đổi).
const ADDRESS_FIELDS = ['recipientName', 'phone', 'province', 'ward', 'streetAddress'];
const FIELD_LABELS = {
  recipientName: 'Tên người nhận',
  phone: 'Số điện thoại',
  province: 'Tỉnh/thành phố',
  ward: 'Phường/xã',
  streetAddress: 'Địa chỉ cụ thể'
};

function validateField(field, value) {
  if (typeof value !== 'string' || value.trim().length < 2) {
    throw new ApiError(400, `${FIELD_LABELS[field]} là bắt buộc`);
  }
  if (field === 'phone' && !PHONE_PATTERN.test(value.trim())) {
    throw new ApiError(400, 'Số điện thoại không hợp lệ');
  }
}

// Tỉnh và Phường phải lấy từ danh mục hành chính và Phường phải thuộc Tỉnh đã chọn.
function validateLocation(province, ward) {
  if (!isKnownProvince(province.trim())) throw new ApiError(400, 'Tỉnh/thành phố không hợp lệ');
  if (!isWardOfProvince(province.trim(), ward.trim())) throw new ApiError(400, 'Phường/xã không thuộc tỉnh/thành phố đã chọn');
}

export function validateFullAddress(body = {}) {
  delete body.district;
  for (const field of ADDRESS_FIELDS) validateField(field, body[field]);
  validateLocation(body.province, body.ward);
}

export function addressValidator(req, res, next) {
  const body = req.body || {};
  delete body.district;
  if (body.isDefault !== undefined && typeof body.isDefault !== 'boolean') {
    throw new ApiError(400, 'Giá trị isDefault không hợp lệ');
  }
  if (req.method === 'PATCH') {
    const provided = ADDRESS_FIELDS.filter((field) => body[field] !== undefined);
    if (!provided.length && body.isDefault === undefined) {
      throw new ApiError(400, 'Cần cập nhật ít nhất một trường địa chỉ');
    }
    for (const field of provided) validateField(field, body[field]);
    if (body.province !== undefined || body.ward !== undefined) {
      if (body.province === undefined || body.ward === undefined) {
        throw new ApiError(400, 'Cần gửi cả tỉnh/thành phố và phường/xã');
      }
      validateLocation(body.province, body.ward);
    }
    return next();
  }
  validateFullAddress(body);
  next();
}
