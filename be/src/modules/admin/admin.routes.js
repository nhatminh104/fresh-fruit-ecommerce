import { Router } from 'express';
import * as controller from './admin.controller.js';
import {
  categoryCreateValidator, categoryUpdateValidator, orderStatusValidator, productCreateValidator, productUpdateValidator,
  reviewApprovalValidator, stockAdjustmentValidator, userUpdateValidator, voucherCreateValidator, voucherUpdateValidator
} from './admin.validator.js';
import uploadRoutes from '../uploads/upload.routes.js';

const router = Router();
router.get('/dashboard', controller.dashboard); router.get('/counters', controller.counters);
router.get('/products', controller.products); router.get('/products/:id', controller.productDetail); router.post('/products', productCreateValidator, controller.createProduct); router.patch('/products/:id', productUpdateValidator, controller.updateProduct); router.delete('/products/:id', controller.deleteProduct);
router.get('/categories', controller.categories); router.get('/categories/:id', controller.categoryDetail); router.post('/categories', categoryCreateValidator, controller.createCategory); router.patch('/categories/:id', categoryUpdateValidator, controller.updateCategory); router.delete('/categories/:id', controller.deleteCategory);
router.get('/orders', controller.orders); router.get('/orders/:id', controller.orderDetail); router.patch('/orders/:id', orderStatusValidator, controller.updateOrder);
router.get('/users', controller.users); router.get('/users/:id', controller.userDetail); router.patch('/users/:id', userUpdateValidator, controller.updateUser); router.post('/users/:id/temporary-password', controller.temporaryPassword);
router.get('/reviews', controller.reviews); router.patch('/reviews/:id', reviewApprovalValidator, controller.updateReview); router.delete('/reviews/:id', controller.deleteReview);
router.get('/vouchers', controller.vouchers); router.get('/vouchers/:id', controller.voucherDetail); router.post('/vouchers', voucherCreateValidator, controller.createVoucher); router.patch('/vouchers/:id', voucherUpdateValidator, controller.updateVoucher); router.delete('/vouchers/:id', controller.deleteVoucher);
router.use('/uploads', uploadRoutes);
router.get('/inventory', controller.inventory); router.patch('/inventory/:productId', stockAdjustmentValidator, controller.adjustStock);
export default router;
