// Dữ liệu và thao tác lặp lại của tests/flow-constraints.test.js: catalog, khách có địa chỉ, thêm vào giỏ,
// đặt đơn, admin chuyển trạng thái. Gắn với một server test (api) đang chạy.
import Category from '../../src/modules/categories/category.model.js';
import Product from '../../src/modules/products/product.model.js';
import Voucher from '../../src/modules/vouchers/voucher.model.js';
import { createOrder } from '../../src/modules/orders/order.service.js';
import { ApiError } from '../../src/utils/ApiError.js';
import { createUserWithToken } from './http.js';

export const DAY_MS = 86400000;
export const ADDRESS = { recipientName: 'Nguyễn Văn A', phone: '0901234567', province: 'HCM', district: 'Q1', ward: 'Bến Nghé', streetAddress: '1 Nguyễn Huệ' };

let sequence = 0;
export const uniqueId = () => `${Date.now().toString(36)}${(sequence += 1)}${Math.random().toString(36).slice(2, 6)}`;

export function flowFixtures(api) {
  async function catalog({ stock = 20, price = 100000 } = {}) {
    const category = await Category.create({ name: `Danh mục ${uniqueId()}`, slug: `dm-${uniqueId()}` });
    const product = await Product.create({ name: `Sản phẩm ${uniqueId()}`, slug: `sp-${uniqueId()}`, category: category._id, price, unit: 'kg', origin: 'VN', stock, isActive: true });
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

  // Thêm vào giỏ qua API rồi tạo đơn bằng service (cùng luật với POST /orders) để không chạm rate limit đặt đơn theo IP.
  // Lỗi nghiệp vụ trả về dạng { status, body } như response HTTP; lỗi khác (bug) vẫn ném ra để test fail rõ.
  async function placeOrder(shopper, product, { quantity = 1, ...body } = {}) {
    if (quantity) await addToCart(shopper, product, quantity);
    try {
      const data = await createOrder({ addressId: shopper.addressId, paymentMethod: 'cod', ...body, user: String(shopper.user._id) });
      return { status: 201, body: { data: JSON.parse(JSON.stringify(data)) } };
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      return { status: error.status, body: { message: error.message } };
    }
  }

  // Đặt đơn qua HTTP thật (validator, rate limit, controller).
  async function placeOrderViaApi(shopper, product, { quantity = 1, ...body } = {}) {
    await addToCart(shopper, product, quantity);
    return api.request('POST', '/orders', { token: shopper.token, body: { addressId: shopper.addressId, paymentMethod: 'cod', ...body } });
  }

  // Admin chuyển đơn lần lượt qua các trạng thái; trả status HTTP của từng bước.
  async function advanceOrder(admin, orderId, statuses = ['confirmed', 'shipping', 'delivered']) {
    const results = [];
    for (const status of statuses) results.push((await api.request('PATCH', `/admin/orders/${orderId}`, { token: admin.token, body: { status } })).status);
    return results;
  }

  const voucher = (extra = {}) => Voucher.create({
    code: `V${uniqueId()}`.toUpperCase(),
    discountType: 'fixed',
    discountValue: 10000,
    startDate: new Date(Date.now() - DAY_MS),
    endDate: new Date(Date.now() + DAY_MS),
    ...extra
  });

  return { catalog, customer, addToCart, placeOrder, placeOrderViaApi, advanceOrder, voucher };
}
