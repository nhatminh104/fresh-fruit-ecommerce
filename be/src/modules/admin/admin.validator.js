// Kiểm tra dữ liệu gửi lên các route admin trước khi vào service (như *.validator.js của các module khác).
const reject = (res, message) => res.status(400).json({ success: false, message });

const ORDER_TARGETS = ['confirmed', 'shipping', 'delivered', 'cancelled'];
export const orderStatusValidator = (req, res, next) => {
  if (!ORDER_TARGETS.includes(req.body?.status)) return reject(res, 'Trạng thái đơn hàng không hợp lệ');
  next();
};

// Nhận true/false hoặc chuỗi "true"/"false" (form), chuẩn hóa về boolean.
export const reviewApprovalValidator = (req, res, next) => {
  const value = req.body?.isApproved;
  if (value === true || value === 'true') req.body.isApproved = true;
  else if (value === false || value === 'false') req.body.isApproved = false;
  else return reject(res, 'Trạng thái duyệt phải là true hoặc false');
  next();
};

// adjustment: số nguyên (âm = xuất kho, bỏ trống = 0); lowStockAt: số nguyên không âm. Phải có ít nhất một thay đổi.
export const stockAdjustmentValidator = (req, res, next) => {
  const { adjustment, lowStockAt } = req.body || {};
  const delta = adjustment === undefined || adjustment === '' ? 0 : Number(adjustment);
  if (!Number.isInteger(delta)) return reject(res, 'Lượng điều chỉnh phải là số nguyên');
  if (lowStockAt !== undefined) {
    const threshold = Number(lowStockAt);
    if (!Number.isInteger(threshold) || threshold < 0) return reject(res, 'Ngưỡng sắp hết hàng phải là số nguyên không âm');
  }
  if (delta === 0 && lowStockAt === undefined) return reject(res, 'Không có thay đổi tồn kho');
  req.body = { adjustment: delta, ...(lowStockAt !== undefined ? { lowStockAt: Number(lowStockAt) } : {}) };
  next();
};
