// Dữ liệu và thao tác lặp lại của tests/flow-constraints.test.js: catalog, khách có địa chỉ, thêm vào giỏ,
// đặt đơn, admin chuyển trạng thái. Gắn với một server test (api) đang chạy.
import Category from '../../src/modules/categories/category.model.js';
import Product from '../../src/modules/products/product.model.js';
import Voucher from '../../src/modules/vouchers/voucher.model.js';
import { createOrder } from '../../src/modules/orders/order.service.js';
import { ApiError } from '../../src/utils/ApiError.js';
import { createUserWithToken, uniqueId } from './http.js';

export { uniqueId };
export const DAY_MS = 86400000;
export const ADDRESS = { recipientName: 'Nguyễn Văn A', phone: '0901234567', province: 'Thành phố Hồ Chí Minh', ward: 'Phường Sài Gòn', streetAddress: '1 Nguyễn Huệ' };

// Field mặc định của một Sản phẩm / Voucher hợp lệ: dùng cho cả dữ liệu tạo thẳng trong DB lẫn body gửi API admin.
export const productFields = (categoryId, extra = {}) => ({ name: `Sản phẩm ${uniqueId()}`, slug: `sp-${uniqueId()}`, category: String(categoryId), price: 100000, unit: 'kg', origin: 'VN', stock: 20, ...extra });
export const voucherFields = (extra = {}) => ({
  code: `V${uniqueId()}`.toUpperCase(),
  discountType: 'fixed',
  discountValue: 10000,
  startDate: new Date(Date.now() - DAY_MS).toISOString(),
  endDate: new Date(Date.now() + DAY_MS).toISOString(),
  ...extra
});

export function flowFixtures(api) {
  async function catalog({ stock = 20, price = 100000 } = {}) {
    const category = await Category.create({ name: `Danh mục ${uniqueId()}`, slug: `dm-${uniqueId()}` });
    const product = await Product.create({ ...productFields(category._id, { price, stock }), isActive: true });
    return { category, product };
  }

  // Khách hàng đã đăng nhập, có sẵn một địa chỉ (mặc định).
  async function customer() {
    const account = await createUserWithToken('customer');
    const res = await api.request('POST', '/addresses', { token: account.token, body: ADDRESS });
    return { ...account, addressId: res.body.data._id };
  }

  const addToCart = (shopper, product, quantity = 1) =>
    api.request('POST', '/carts/items', { token: shopper.token, body: { product: String(product._id), quantity } });

  // Thêm vào giỏ, bắt buộc thành công: bước chuẩn bị hỏng thì test fail ngay, không nhầm sang lỗi của bước đang kiểm.
  async function mustAddToCart(shopper, product, quantity) {
    const res = await addToCart(shopper, product, quantity);
    if (res.status !== 201) throw new Error(`Chuẩn bị giỏ thất bại: ${res.status} ${res.body?.message}`);
  }

  // Checkout giỏ hiện có bằng service createOrder (cùng luật với POST /orders) để không chạm rate limit đặt đơn theo IP.
  // Lỗi nghiệp vụ trả về dạng { status, body } như response HTTP; lỗi khác (bug) vẫn ném ra để test fail rõ.
  async function checkout(shopper, body = {}) {
    try {
      const data = await createOrder({ addressId: shopper.addressId, paymentMethod: 'cod', ...body, user: String(shopper.user._id) });
      return { status: 201, body: { data: JSON.parse(JSON.stringify(data)) } };
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      return { status: error.status, body: { message: error.message } };
    }
  }

  // Thêm sản phẩm vào giỏ rồi checkout.
  async function placeOrder(shopper, product, { quantity = 1, ...body } = {}) {
    await mustAddToCart(shopper, product, quantity);
    return checkout(shopper, body);
  }

  // Đặt đơn qua HTTP thật (validator, rate limit, controller).
  async function placeOrderViaApi(shopper, product, { quantity = 1, ...body } = {}) {
    await mustAddToCart(shopper, product, quantity);
    return api.request('POST', '/orders', { token: shopper.token, body: { addressId: shopper.addressId, paymentMethod: 'cod', ...body } });
  }

  // Chuyển đơn lần lượt qua các trạng thái, trả status HTTP của từng bước. Admin xác nhận/giao; bước `delivered` là Khách hàng (shopper) bấm Đã nhận hàng.
  async function advanceOrder(admin, orderId, statuses = ['confirmed', 'shipping', 'delivered'], shopper = null) {
    const results = [];
    for (const status of statuses) {
      const res = status === 'delivered' && shopper
        ? await api.request('POST', `/orders/${orderId}/receive`, { token: shopper.token })
        : await api.request('PATCH', `/admin/orders/${orderId}`, { token: admin.token, body: { status } });
      results.push(res.status);
    }
    return results;
  }

  const voucher = (extra = {}) => Voucher.create(voucherFields(extra));

  return { catalog, customer, addToCart, mustAddToCart, checkout, placeOrder, placeOrderViaApi, advanceOrder, voucher };
}
