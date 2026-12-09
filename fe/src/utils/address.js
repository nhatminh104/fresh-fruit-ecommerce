// Địa chỉ theo địa giới 2 cấp (Tỉnh/Thành phố -> Phường/Xã, từ 01/07/2025).
// Địa chỉ lưu trước đó có thể còn Quận/Huyện: vẫn hiển thị nếu có.
export const formatAddress = (address = {}) =>
  [address.streetAddress, address.ward, address.district, address.province].filter(Boolean).join(', ');

// Danh mục hành chính (~65KB) chỉ tải khi mở form địa chỉ, không nằm trong bundle chính.
// Bản sao của be/src/data/vnAdministrativeUnits.json (address.test.js so khớp).
let unitsPromise;
export function loadAdministrativeUnits() {
  unitsPromise ||= import('../data/vnAdministrativeUnits.json')
    .then((module) => module.default)
    .catch((error) => {
      unitsPromise = undefined;
      throw error;
    });
  return unitsPromise;
}
