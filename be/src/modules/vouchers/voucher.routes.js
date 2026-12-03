import { Router } from 'express';
import { requireAuth, requireCustomer } from '../../middlewares/authMiddleware.js';
import { listController, quoteController } from './voucher.controller.js';

const router = Router();
router.get('/', listController);
router.post('/quote', requireAuth, requireCustomer, quoteController);
export default router;
