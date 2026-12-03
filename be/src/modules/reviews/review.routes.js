import { Router } from 'express';
import { requireAuth, requireCustomer } from '../../middlewares/authMiddleware.js';
import { listController, latestController, mineController, createController } from './review.controller.js';
import { reviewValidator } from './review.validator.js';

const router = Router();

router.get('/latest', latestController);
router.get('/product/:productId', listController);
router.get('/mine', requireAuth, requireCustomer, mineController);
router.post('/', requireAuth, requireCustomer, reviewValidator, createController);

export default router;
