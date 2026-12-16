import api from './api';
export const getOrders = () => api.get('/orders');
export const getOrder = (id) => api.get(`/orders/${id}`);
export const createOrder = (payload) => api.post('/orders', payload);
export const cancelOrder = (id) => api.post(`/orders/${id}/cancel`);
// Đơn đang giao: khách xác nhận đã nhận (-> đã giao) hoặc trả hàng (-> đã hủy).
export const receiveOrder = (id) => api.post(`/orders/${id}/receive`);
export const returnOrder = (id) => api.post(`/orders/${id}/return`);
export const updateOrderShippingAddress = (id, payload) => api.patch(`/orders/${id}/shipping-address`, payload);
