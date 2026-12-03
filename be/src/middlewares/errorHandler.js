// Message tự viết trong schema (tiếng Việt) giữ nguyên; message mặc định tiếng Anh của Mongoose đổi sang tiếng Việt.
const VIETNAMESE = /[à-ỹđ]/i;
function validationMessage(item) {
  if (VIETNAMESE.test(item.message)) return item.message;
  return item.kind === 'required' ? `Thiếu ${item.path}` : `Giá trị ${item.path} không hợp lệ`;
}

export function errorHandler(err, req, res, next) {
  let status = err.status || 500;
  let message = err.message || 'Đã có lỗi xảy ra, vui lòng thử lại sau';
  if (err.name === 'CastError') { status = 400; message = `Giá trị ${err.path || 'gửi lên'} không hợp lệ`; }
  if (err.name === 'ValidationError') { status = 400; message = Object.values(err.errors).map(validationMessage).join(', '); }
  if (err.code === 11000) { status = 409; message = 'Dữ liệu bị trùng với một bản ghi đã có'; }
  if (err.type === 'entity.parse.failed') { status = 400; message = 'Dữ liệu gửi lên không phải JSON hợp lệ'; }
  if (err.type === 'entity.too.large') { status = 413; message = 'Dữ liệu gửi lên vượt quá dung lượng cho phép'; }
  if (status >= 500) {
    // Chi tiết lỗi chỉ ghi ở server, không trả về client.
    console.error(err);
    message = 'Đã có lỗi xảy ra, vui lòng thử lại sau';
  }
  res.status(status).json({ success: false, message });
}
