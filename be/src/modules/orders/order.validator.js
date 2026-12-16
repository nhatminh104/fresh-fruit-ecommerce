import { validateFullAddress } from '../addresses/address.validator.js';

export const orderValidator = (req, res, next) => { const body = req.body || {}; if (typeof body.addressId !== 'string' || !/^[a-f\d]{24}$/i.test(body.addressId)) return res.status(400).json({ success: false, message: 'Vui lòng chọn địa chỉ giao hàng' }); if (!['cod', 'mock'].includes(body.paymentMethod || 'cod')) return res.status(400).json({ success: false, message: 'Phương thức thanh toán không được hỗ trợ' }); if (body.idempotencyKey !== undefined && (typeof body.idempotencyKey !== 'string' || body.idempotencyKey.trim().length < 8 || body.idempotencyKey.length > 120)) return res.status(400).json({ success: false, message: 'Mã định danh đơn hàng không hợp lệ' }); next(); };

export const updateShippingAddressValidator = (req, res, next) => {
  const body = req.body || {};
  if (body.addressId !== undefined) {
    if (typeof body.addressId !== 'string' || !/^[a-f\d]{24}$/i.test(body.addressId)) {
      return res.status(400).json({ success: false, message: 'Mã địa chỉ giao hàng không hợp lệ' });
    }
    return next();
  }
  validateFullAddress(body);
  next();
};
