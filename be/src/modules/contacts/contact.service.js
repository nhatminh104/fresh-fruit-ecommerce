import Contact from './contact.model.js';
import { ApiError } from '../../utils/ApiError.js';

// Tên và email lấy từ tài khoản đang đăng nhập nên khách chỉ gửi Chủ đề và Nội dung.
export const createContact = ({ user, subject, message }) => Contact.create({ user, subject, message });
export const listUserContacts = (userId) => Contact.find({ user: userId }).sort({ createdAt: -1 }).select('-repliedBy').lean();

export const listContacts = () => Contact.find().populate('user', 'fullName email phone').sort({ createdAt: -1 }).lean();

// Admin trả lời (hoặc sửa câu trả lời) một yêu cầu; khách xem câu trả lời ở trang Liên hệ.
export async function replyContact(contactId, reply, adminId) {
  const contact = await Contact.findByIdAndUpdate(
    contactId,
    { $set: { reply, repliedAt: new Date(), repliedBy: adminId } },
    { new: true, runValidators: true }
  ).populate('user', 'fullName email phone');
  if (!contact) throw new ApiError(404, 'Không tìm thấy yêu cầu liên hệ');
  return contact;
}
