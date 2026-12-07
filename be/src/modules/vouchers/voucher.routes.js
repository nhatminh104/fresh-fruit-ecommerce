import { Router } from 'express';
import { optionalAuth, requireAuth, requireCustomer } from '../../middlewares/authMiddleware.js';
import { listController, quoteController } from './voucher.controller.js';

const router = Router();
router.get('/', optionalAuth, listController);
router.post('/quote', requireAuth, requireCustomer, quoteController);
export default router;
