import User from './user.model.js';

// MongoDB không có khóa đọc: hai transaction cùng đọc rồi ghi vào các document KHÁC nhau đều commit được
// (vd: cùng đếm "còn admin khác" rồi hạ quyền nhau). Ghi một dấu lên các document User liên quan trong transaction
// làm chúng xung đột ghi; withTransaction chạy lại bên thua và nó đọc thấy dữ liệu mới.
export const lockUsers = (filter, session) =>
  User.updateMany(filter, { $currentDate: { concurrencyGuardAt: true } }, { session, timestamps: false });
