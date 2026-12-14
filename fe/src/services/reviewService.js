import api from './api';
export const getReviews = (productId, params) => api.get(`/reviews/product/${productId}`, { params });
export const getLatestReviews = (limit = 6) => api.get('/reviews/latest', { params: { limit } });
export const createReview = (payload) => api.post('/reviews', payload);
export const getMyReviews = () => api.get('/reviews/mine');
