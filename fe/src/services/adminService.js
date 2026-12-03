import api from './api';

const unwrap = (request) => request.then((response) => response.data.data);
export const getDashboard = () => unwrap(api.get('/admin/dashboard'));
export const getCounters = () => unwrap(api.get('/admin/counters'));
export const listAdmin = (resource) => unwrap(api.get(`/admin/${resource}`));
export const getAdmin = (resource, id) => unwrap(api.get(`/admin/${resource}/${id}`));
export const createAdmin = (resource, payload) => unwrap(api.post(`/admin/${resource}`, payload));
export const updateAdmin = (resource, id, payload) => unwrap(api.patch(`/admin/${resource}/${id}`, payload));
export const setTemporaryPassword = (userId) => unwrap(api.post(`/admin/users/${userId}/temporary-password`));
export const deleteAdmin = (resource, id) => unwrap(api.delete(`/admin/${resource}/${id}`));
// Gửi nguyên file ảnh làm body; backend trả { url: '/uploads/images/...' }.
export const uploadImage = (file) => unwrap(api.post('/admin/uploads', file, { headers: { 'Content-Type': file.type } }));
