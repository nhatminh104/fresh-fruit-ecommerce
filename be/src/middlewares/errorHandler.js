export function errorHandler(err, req, res, next) {
  let status = err.status || 500;
  let message = err.message || 'Internal server error';
  if (err.name === 'CastError') { status = 400; message = `Invalid ${err.path || 'resource'} value`; }
  if (err.name === 'ValidationError') { status = 400; message = Object.values(err.errors).map((item) => item.message).join(', '); }
  if (err.code === 11000) { status = 409; message = 'A record with the same unique value already exists'; }
  if (err.type === 'entity.parse.failed') { status = 400; message = 'Dữ liệu gửi lên không phải JSON hợp lệ'; }
  if (status >= 500) {
    // Chi tiết lỗi chỉ ghi ở server, không trả về client.
    console.error(err);
    message = 'Đã có lỗi xảy ra, vui lòng thử lại sau';
  }
  res.status(status).json({ success: false, message });
}
