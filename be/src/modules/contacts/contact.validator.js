import { ApiError } from '../../utils/ApiError.js';

const filled = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max;

// Khách chỉ gửi Chủ đề + Nội dung; field khác (vd: user) bị bỏ, người gửi lấy từ phiên đăng nhập.
export function contactValidator(req, res, next) {
  const { subject, message } = req.body || {};
  if (!filled(subject, 200)) throw new ApiError(400, 'Chủ đề là bắt buộc (tối đa 200 ký tự)');
  if (!filled(message, 2000)) throw new ApiError(400, 'Nội dung là bắt buộc (tối đa 2000 ký tự)');
  req.body = { subject: subject.trim(), message: message.trim() };
  next();
}

export function contactReplyValidator(req, res, next) {
  const { reply } = req.body || {};
  if (!filled(reply, 2000)) throw new ApiError(400, 'Nội dung phản hồi là bắt buộc (tối đa 2000 ký tự)');
  req.body = { reply: reply.trim() };
  next();
}
