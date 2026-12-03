import { Router } from 'express';
import { addItemController, clearCartController, getCartController, removeItemController, updateItemController } from './cart.controller.js';
const router = Router();
router.get('/', getCartController);
router.post('/items', addItemController);
router.patch('/items', updateItemController);
router.delete('/items/:productId', removeItemController);
router.delete('/', clearCartController);
export default router;
