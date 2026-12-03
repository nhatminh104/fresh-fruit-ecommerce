import api from './api';
export const getVouchers = () => api.get('/vouchers');
// Kiểm tra mã cho giỏ hiện tại bằng luật của backend; trả số tiền giảm và tổng dự kiến.
export const quoteVoucher = (code) => api.post('/vouchers/quote', { code });
