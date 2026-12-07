import { listVouchers, quoteVoucher } from './voucher.service.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

export const listController = asyncHandler(async (req, res) => res.json({ success: true, data: await listVouchers({ userId: req.user?.id }) }));
export const quoteController = asyncHandler(async (req, res) => res.json({ success: true, data: await quoteVoucher(req.user.id, req.body?.code) }));
