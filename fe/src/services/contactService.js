import api from './api';
// Liên hệ: tên và email lấy từ tài khoản đang đăng nhập, chỉ gửi Chủ đề + Nội dung.
export const createContact = (payload) => api.post('/contacts', payload);
export const getMyContacts = () => api.get('/contacts/mine');
