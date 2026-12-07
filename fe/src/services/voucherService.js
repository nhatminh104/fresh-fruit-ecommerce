import api from './api';

// Trang voucher là trang công khai: phiên đăng nhập hỏng (làm mới phiên thất bại) thì xem như khách vãng lai,
// không để trang lỗi. Người đã đăng nhập nhận thêm mã voucher.
export const getVouchers = () =>
  api.get('/vouchers').catch((error) => {
    if (error?.response?.status === 401 || error?.config?.url === '/auth/refresh') {
      return api.get('/vouchers', { skipAuth: true, skipAuthRefresh: true });
    }
    throw error;
  });
// Kiểm tra mã cho giỏ hiện tại bằng luật của backend; trả số tiền giảm và tổng dự kiến.
export const quoteVoucher = (code) => api.post('/vouchers/quote', { code });
