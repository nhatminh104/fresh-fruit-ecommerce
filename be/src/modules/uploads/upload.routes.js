import express, { Router } from 'express';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { MAX_IMAGE_BYTES } from '../../config/uploads.js';
import { saveImage } from './upload.service.js';

// POST /api/admin/uploads: body là nội dung file ảnh (Content-Type image/jpeg | image/png | image/webp).
// Gắn dưới /admin nên đã qua requireAuth + requireAdmin.
const router = Router();
router.post(
  '/',
  express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: MAX_IMAGE_BYTES }),
  asyncHandler(async (req, res) => res.status(201).json({ success: true, data: await saveImage(req.body) }))
);
export default router;
