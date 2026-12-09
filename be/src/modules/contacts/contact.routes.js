import { Router } from 'express';
import { rateLimit } from '../../middlewares/rateLimit.js';
import { createController, mineController } from './contact.controller.js';
import { contactValidator } from './contact.validator.js';

const router = Router();
const contactLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10, message: 'Bạn gửi quá nhiều yêu cầu liên hệ, vui lòng thử lại sau' });
router.get('/mine', mineController);
router.post('/', contactLimiter, contactValidator, createController);
export default router;
