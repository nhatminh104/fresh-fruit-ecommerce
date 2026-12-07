import { Router } from 'express';
import { optionalAuth, requireAuth, requireCustomer } from '../../middlewares/authMiddleware.js';
import { byUser, rateLimit } from '../../middlewares/rateLimit.js';
import { listController, quoteController } from './voucher.controller.js';

// Giới hạn số lần kiểm tra mã theo tài khoản: chặn dò mã Voucher không công khai qua endpoint này.
const quoteLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, key: byUser, message: 'Bạn kiểm tra mã giảm giá quá nhiều lần, vui lòng thử lại sau' });

const router = Router();
router.get('/', optionalAuth, listController);
router.post('/quote', requireAuth, requireCustomer, quoteLimiter, quoteController);
export default router;
