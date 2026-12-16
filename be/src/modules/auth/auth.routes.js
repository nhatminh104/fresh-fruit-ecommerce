import { Router } from 'express';
import { requireAuth } from '../../middlewares/authMiddleware.js';
import { rateLimit } from '../../middlewares/rateLimit.js';
import {
  changePasswordController,
  forgotPasswordController,
  loginController,
  logoutAllController,
  logoutController,
  meController,
  refreshController,
  registerController,
  resetPasswordController
} from './auth.controller.js';
import {
  changePasswordValidator,
  forgotPasswordValidator,
  loginValidator,
  refreshValidator,
  registerValidator,
  resetPasswordValidator
} from './auth.validator.js';

const router = Router();

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 40 });
// Refresh chạy tự động khi access token hết hạn: bộ đếm riêng, rộng hơn, để nhiều người chung một IP (NAT, phòng lab)
// không bị đăng xuất hàng loạt vì refresh ăn hết hạn mức đăng nhập (và ngược lại).
const refreshLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 300 });

router.post('/register', authLimiter, registerValidator, registerController);
router.post('/login', authLimiter, loginValidator, loginController);
router.post('/refresh', refreshLimiter, refreshValidator, refreshController);
router.post('/logout', logoutController);
router.post('/forgot-password', authLimiter, forgotPasswordValidator, forgotPasswordController);
router.post('/reset-password', authLimiter, resetPasswordValidator, resetPasswordController);
router.get('/me', requireAuth, meController);
router.post('/logout-all', requireAuth, logoutAllController);
router.post('/change-password', requireAuth, authLimiter, changePasswordValidator, changePasswordController);

export default router;
