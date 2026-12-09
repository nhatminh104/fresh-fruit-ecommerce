import { asyncHandler } from '../../utils/asyncHandler.js';
import { createContact, listUserContacts } from './contact.service.js';

export const createController = asyncHandler(async (req, res) =>
  res.status(201).json({ success: true, data: await createContact({ ...req.body, user: req.user.id }) }));
export const mineController = asyncHandler(async (req, res) => res.json({ success: true, data: await listUserContacts(req.user.id) }));
