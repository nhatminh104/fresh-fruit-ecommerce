import crypto from 'node:crypto';
import mongoose from 'mongoose';
import Category from '../categories/category.model.js';
import Order from '../orders/order.model.js';
import Product from '../products/product.model.js';
import Review from '../reviews/review.model.js';
import User from '../users/user.model.js';
import Voucher from '../vouchers/voucher.model.js';
import Payment from '../payments/payment.model.js';
import { ApiError } from '../../utils/ApiError.js';
import { cancelOrder, withRefund } from '../orders/order.service.js';
import AuthSession from '../auth/auth.model.js';
import { hashPassword } from '../../utils/password.js';

const id = (value, label = 'Id') => {
  if (!mongoose.isValidObjectId(value)) throw new ApiError(400, `${label} không hợp lệ`);
  return value;
};

// Field nhận null/'' để admin xóa trống giá trị tùy chọn (không áp dụng cho field bắt buộc).
const CLEARABLE = new Set(['originalPrice', 'description', 'origin', 'image', 'maxDiscount', 'usageLimit']);
const isEmpty = (value) => value === null || value === '';

const pick = (source, fields) => Object.fromEntries(
  fields
    .filter((field) => source[field] !== undefined && !(CLEARABLE.has(field) && isEmpty(source[field])))
    .map((field) => [field, source[field]])
);

// Update document: field rỗng trong CLEARABLE bị $unset thay vì bị bỏ qua.
const toUpdate = (source, fields) => {
  const $set = pick(source, fields);
  const $unset = Object.fromEntries(fields.filter((field) => CLEARABLE.has(field) && isEmpty(source[field])).map((field) => [field, 1]));
  return { $set, ...(Object.keys($unset).length ? { $unset } : {}) };
};

const findOr404 = async (Model, value, label) => {
  const item = await Model.findById(id(value, `Mã ${label}`)).lean();
  if (!item) throw new ApiError(404, `Không tìm thấy ${label}`);
  return item;
};

// Sản phẩm đang bán có Tồn kho ≤ Ngưỡng sắp hết hàng. Dashboard và màn hình Tồn kho dùng chung điều kiện này.
const LOW_STOCK_FILTER = { isActive: true, $expr: { $lte: ['$stock', { $ifNull: ['$lowStockAt', 5] }] } };

const assertThreshold = (value) => {
  const threshold = Number(value);
  if (!Number.isInteger(threshold) || threshold < 0) throw new ApiError(400, 'Ngưỡng sắp hết hàng phải là số nguyên không âm');
  return threshold;
};

// Đơn tính vào doanh thu: chưa hủy, chưa hoàn tiền, đã giao hoặc đã thanh toán.
const REVENUE_MATCH = { status: { $ne: 'cancelled' }, paymentStatus: { $ne: 'refunded' }, $or: [{ status: 'delivered' }, { paymentStatus: 'paid' }] };

// Cửa hàng ở Việt Nam (UTC+7, không đổi giờ): tháng/ngày trên Dashboard tính theo giờ Việt Nam.
const SHOP_TIMEZONE = 'Asia/Ho_Chi_Minh';
const SHOP_UTC_OFFSET_MS = 7 * 60 * 60 * 1000;
export function shopMonthStart(monthsBack = 0, now = new Date()) {
  const local = new Date(now.getTime() + SHOP_UTC_OFFSET_MS);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() - monthsBack, 1) - SHOP_UTC_OFFSET_MS);
}

export async function counters() {
  const [pendingOrders, lowStockCount] = await Promise.all([
    Order.countDocuments({ status: 'pending' }),
    Product.countDocuments(LOW_STOCK_FILTER)
  ]);
  return { pendingOrders, lowStockCount };
}

export async function dashboard() {
  const sixMonthsAgo = shopMonthStart(5);
  const monthStart = shopMonthStart(0);

  const [users, customers, pendingOrders, products, orders, revenue, ordersByStatus, ordersByPayment, monthlyRevenue, dailyRevenue, topProducts, lowStock, lowStockProducts, recentOrders, latestReviews] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ role: 'customer' }),
    Order.countDocuments({ status: 'pending' }),
    Product.countDocuments({ isActive: true }),
    Order.countDocuments(),
    Order.aggregate([{ $match: REVENUE_MATCH }, { $group: { _id: null, total: { $sum: '$totalAmount' } } }]),
    Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Order.aggregate([
      { $match: REVENUE_MATCH },
      { $group: { _id: '$paymentMethod', count: { $sum: 1 }, total: { $sum: '$totalAmount' } } }
    ]),
    Order.aggregate([
      { $match: { ...REVENUE_MATCH, createdAt: { $gte: sixMonthsAgo } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt', timezone: SHOP_TIMEZONE } }, total: { $sum: '$totalAmount' }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } }
    ]),
    Order.aggregate([
      { $match: { ...REVENUE_MATCH, createdAt: { $gte: monthStart } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: SHOP_TIMEZONE } }, total: { $sum: '$totalAmount' }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } }
    ]),
    Order.aggregate([
      { $match: REVENUE_MATCH },
      { $unwind: '$items' },
      { $group: { _id: '$items.product', name: { $first: '$items.productName' }, quantity: { $sum: '$items.quantity' }, revenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } } } },
      {
        $facet: {
          // Tổng đã bán của mọi sản phẩm: mẫu số cho % của từng sản phẩm bán chạy.
          total: [{ $group: { _id: null, quantity: { $sum: '$quantity' } } }],
          top: [
            { $sort: { quantity: -1 } },
            { $limit: 5 },
            // Ảnh và giá hiện tại lấy từ sản phẩm (tên giữ theo đơn để sản phẩm đã xóa vẫn hiển thị)
            { $lookup: { from: 'products', localField: '_id', foreignField: '_id', as: 'product', pipeline: [{ $project: { images: { $slice: ['$images', 1] }, price: 1, unit: 1, slug: 1 } }] } },
            { $set: { product: { $first: '$product' } } },
            { $project: { name: 1, quantity: 1, revenue: 1, image: { $first: '$product.images' }, price: '$product.price', unit: '$product.unit', slug: '$product.slug' } }
          ]
        }
      }
    ]),
    Product.countDocuments(LOW_STOCK_FILTER),
    Product.find(LOW_STOCK_FILTER).sort({ stock: 1, name: 1 }).limit(5).select({ name: 1, stock: 1, lowStockAt: 1, images: { $slice: 1 } }).lean(),
    Order.find().sort({ createdAt: -1 }).limit(5).populate('user', 'fullName email').select('orderCode status paymentStatus totalAmount createdAt user').lean(),
    Review.find().sort({ createdAt: -1 }).limit(4).populate('user', 'fullName').populate('product', 'name images').select('rating comment isApproved createdAt user product').lean()
  ]);

  return {
    users,
    customers,
    pendingOrders,
    products,
    orders,
    revenue: revenue[0]?.total || 0,
    ordersByStatus: ordersByStatus.map((s) => ({ status: s._id, count: s.count })),
    ordersByPayment: ordersByPayment.map((p) => ({ method: p._id, count: p.count, total: p.total })),
    monthlyRevenue,
    dailyRevenue,
    topProducts: topProducts[0].top,
    totalSold: topProducts[0].total[0]?.quantity || 0,
    lowStockCount: lowStock,
    lowStockProducts: lowStockProducts.map((p) => ({ ...p, lowStockAt: p.lowStockAt ?? 5 })),
    recentOrders,
    latestReviews
  };
}

export const listProducts = () => Product.find().populate('category', 'name slug').sort({ createdAt: -1 }).lean();
export const getProduct = (productId) => findOr404(Product, productId, 'sản phẩm');
async function assertCategoryExists(categoryId) {
  if (categoryId === undefined || categoryId === null || categoryId === '') return;
  if (!mongoose.isValidObjectId(categoryId)) throw new ApiError(400, 'Danh mục không hợp lệ');
  const category = await Category.findById(categoryId).select('_id').lean();
  if (!category) throw new ApiError(400, 'Danh mục không tồn tại');
}

export async function createProduct(payload) {
  if (payload.stock !== undefined) {
    const stock = Number(payload.stock);
    if (!Number.isInteger(stock) || stock < 0) throw new ApiError(400, 'Tồn kho phải là số nguyên không âm');
  }
  if (payload.lowStockAt !== undefined) assertThreshold(payload.lowStockAt);
  await assertCategoryExists(payload.category);
  return Product.create(pick(payload, ['name', 'slug', 'description', 'category', 'price', 'originalPrice', 'unit', 'origin', 'images', 'stock', 'lowStockAt', 'isFeatured', 'isActive']));
}
// Tồn kho chỉ thay đổi qua Điều chỉnh tồn kho (adjustStock) hoặc đơn hàng, không ghi đè ở đây.
export async function updateProduct(productId, payload) {
  if (payload.stock !== undefined) throw new ApiError(400, 'Dùng màn hình Tồn kho để điều chỉnh số lượng');
  await assertCategoryExists(payload.category);
  const product = await Product.findByIdAndUpdate(id(productId, 'Mã sản phẩm'), toUpdate(payload, ['name', 'slug', 'description', 'category', 'price', 'originalPrice', 'unit', 'origin', 'images', 'isFeatured', 'isActive']), { new: true, runValidators: true });
  if (!product) throw new ApiError(404, 'Không tìm thấy sản phẩm');
  return product;
}
export async function archiveProduct(productId) {
  return updateProduct(productId, { isActive: false });
}

export const listCategories = () => Category.find().sort({ name: 1 }).lean();
export const getCategory = (categoryId) => findOr404(Category, categoryId, 'danh mục');
export async function createCategory(payload) { return Category.create(pick(payload, ['name', 'slug', 'description', 'image', 'isActive'])); }
export async function updateCategory(categoryId, payload) {
  const category = await Category.findByIdAndUpdate(id(categoryId, 'Mã danh mục'), toUpdate(payload, ['name', 'slug', 'description', 'image', 'isActive']), { new: true, runValidators: true });
  if (!category) throw new ApiError(404, 'Không tìm thấy danh mục');
  return category;
}
export async function archiveCategory(categoryId) { return updateCategory(categoryId, { isActive: false }); }

export const listOrders = () => Order.find().populate('user', 'fullName email').sort({ createdAt: -1 }).lean();
export async function getOrder(orderId) { const order = await Order.findById(id(orderId, 'Mã đơn hàng')).populate('user', 'fullName email').lean(); if (!order) throw new ApiError(404, 'Không tìm thấy đơn hàng'); return withRefund(order); }
// Đổi Trạng thái đơn có điều kiện trên trạng thái hiện tại (compare-and-swap) trong một transaction:
// nếu khách vừa hủy đơn, admin không thể "hồi sinh" đơn đó.
export async function updateOrder(orderId, status) {
  id(orderId, 'Mã đơn hàng');
  if (status === 'cancelled') return cancelOrder({ orderId });
  const fromStatuses = Object.keys(Order.allowedTransitions).filter((from) => Order.allowedTransitions[from].includes(status));
  if (!fromStatuses.length) throw new ApiError(400, 'Không thể chuyển đơn hàng sang trạng thái này');

  const session = await mongoose.startSession();
  try {
    let updated;
    await session.withTransaction(async () => {
      const current = await Order.findById(orderId).session(session).lean();
      if (!current) throw new ApiError(404, 'Không tìm thấy đơn hàng');
      if (!fromStatuses.includes(current.status)) throw new ApiError(400, 'Không thể chuyển đơn hàng sang trạng thái này');

      const codDelivered = status === 'delivered' && current.paymentMethod === 'cod';
      updated = await Order.findOneAndUpdate(
        { _id: orderId, status: current.status },
        { $set: { status, ...(codDelivered ? { paymentStatus: 'paid' } : {}) } },
        { new: true, session }
      );
      if (!updated) throw new ApiError(409, 'Đơn hàng vừa thay đổi trạng thái, vui lòng tải lại');

      if (codDelivered) {
        // COD có thể chưa từng tạo Payment -> upsert để Order/Payment luôn nhất quán
        await Payment.findOneAndUpdate(
          { order: updated._id },
          { $set: { status: 'paid' }, $setOnInsert: { order: updated._id, method: 'cod', amount: updated.totalAmount } },
          { upsert: true, new: true, session }
        );
      }
    });
    return updated;
  } finally {
    await session.endSession();
  }
}

export const listUsers = () => User.find().sort({ createdAt: -1 }).lean();
export async function getUser(userId) { const user = await User.findById(id(userId, 'Mã người dùng')).lean(); if (!user) throw new ApiError(404, 'Không tìm thấy người dùng'); return user; }
export async function updateUser(userId, payload, actorId) {
  const set = pick(payload, ['fullName', 'phone', 'role', 'status']);
  if (actorId && String(userId) === String(actorId) && (set.role !== undefined || set.status !== undefined)) {
    throw new ApiError(400, 'Không thể tự thay đổi vai trò hoặc trạng thái tài khoản của chính mình');
  }
  const target = await User.findById(id(userId, 'Mã người dùng')).lean();
  if (!target) throw new ApiError(404, 'Không tìm thấy người dùng');
  const demotesAdmin =
    (set.role !== undefined && set.role !== 'admin') ||
    (set.status !== undefined && set.status !== 'active');
  if (target.role === 'admin' && demotesAdmin) {
    const otherActiveAdmins = await User.countDocuments({
      _id: { $ne: target._id },
      role: 'admin',
      status: 'active'
    });
    if (otherActiveAdmins === 0) {
      throw new ApiError(400, 'Không thể hạ quyền hoặc vô hiệu hóa quản trị viên đang hoạt động cuối cùng');
    }
  }
  const user = await User.findByIdAndUpdate(id(userId, 'Mã người dùng'), { $set: set }, { new: true, runValidators: true });
  if (!user) throw new ApiError(404, 'Không tìm thấy người dùng');
  return user;
}

// Mật khẩu tạm 10 ký tự, luôn có chữ và số để qua quy tắc mật khẩu khi khách đổi lại.
function generateTemporaryPassword() {
  const letters = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
  const digits = '23456789';
  const all = letters + digits;
  const chars = [letters[crypto.randomInt(letters.length)], digits[crypto.randomInt(digits.length)]];
  while (chars.length < 10) chars.push(all[crypto.randomInt(all.length)]);
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

// Chưa có dịch vụ email nên khách quên mật khẩu liên hệ cửa hàng; admin đặt mật khẩu tạm và báo cho khách.
// Mật khẩu chỉ trả về một lần, mọi phiên đăng nhập cũ của khách bị thu hồi.
export async function setTemporaryPassword(userId, actorId) {
  if (actorId && String(userId) === String(actorId)) {
    throw new ApiError(400, 'Không thể đặt mật khẩu tạm cho chính mình, hãy dùng chức năng đổi mật khẩu');
  }
  const target = await User.findById(id(userId, 'Mã người dùng')).lean();
  if (!target) throw new ApiError(404, 'Không tìm thấy người dùng');
  if (target.role !== 'customer') throw new ApiError(400, 'Chỉ đặt mật khẩu tạm cho tài khoản khách hàng');

  const temporaryPassword = generateTemporaryPassword();
  await User.updateOne(
    { _id: target._id },
    { $set: { password: await hashPassword(temporaryPassword) }, $unset: { passwordResetTokenHash: 1, passwordResetExpiresAt: 1 } }
  );
  await AuthSession.updateMany({ user: target._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
  return { temporaryPassword };
}

export const listReviews = () => Review.find().populate('user', 'fullName email').populate('product', 'name images').sort({ createdAt: -1 }).lean();
const parseBoolean = (value) => {
  if (value === true || value === 'true') return true;
  if (value === false || value === 'false') return false;
  return undefined;
};

export async function updateReview(reviewId, isApproved) {
  const approved = parseBoolean(isApproved);
  if (approved === undefined) throw new ApiError(400, 'Trạng thái duyệt phải là true hoặc false');
  const review = await Review.findByIdAndUpdate(id(reviewId, 'Mã đánh giá'), { $set: { isApproved: approved } }, { new: true });
  if (!review) throw new ApiError(404, 'Không tìm thấy đánh giá');
  return review;
}
export async function deleteReview(reviewId) { const result = await Review.findByIdAndDelete(id(reviewId, 'Mã đánh giá')); if (!result) throw new ApiError(404, 'Không tìm thấy đánh giá'); return { deleted: true }; }

export const listVouchers = () => Voucher.find().sort({ createdAt: -1 }).lean();
export const getVoucher = (voucherId) => findOr404(Voucher, voucherId, 'voucher');
export async function createVoucher(payload) { return Voucher.create(pick(payload, ['code', 'description', 'discountType', 'discountValue', 'minOrderValue', 'maxDiscount', 'startDate', 'endDate', 'usageLimit', 'isActive'])); }
// Validator của schema dựa vào this.startDate / this.discountType nên không chạy đúng khi update;
// kiểm tra lại trên dữ liệu sau khi gộp.
function assertVoucherRules(voucher) {
  if (voucher.startDate && voucher.endDate && new Date(voucher.endDate) < new Date(voucher.startDate)) {
    throw new ApiError(400, 'Ngày kết thúc phải sau ngày bắt đầu');
  }
  if (voucher.discountType === 'percent' && Number(voucher.discountValue) > 100) {
    throw new ApiError(400, 'Giảm theo phần trăm không được vượt quá 100%');
  }
}

export async function updateVoucher(voucherId, payload) {
  const existing = await Voucher.findById(id(voucherId, 'Mã voucher')).lean();
  if (!existing) throw new ApiError(404, 'Không tìm thấy voucher');
  assertVoucherRules({ ...existing, ...pick(payload, ['discountType', 'discountValue', 'startDate', 'endDate']) });
  if (payload.usageLimit !== undefined && !isEmpty(payload.usageLimit)) {
    const limit = Number(payload.usageLimit);
    if (!Number.isInteger(limit) || limit < 1) throw new ApiError(400, 'Giới hạn lượt dùng phải là số nguyên >= 1');
    if (limit < (existing.usedCount || 0)) throw new ApiError(400, `Không thể giảm giới hạn xuống dưới số lượt đã dùng (${existing.usedCount})`);
  }
  const voucher = await Voucher.findByIdAndUpdate(id(voucherId, 'Mã voucher'), toUpdate(payload, ['code', 'description', 'discountType', 'discountValue', 'minOrderValue', 'maxDiscount', 'startDate', 'endDate', 'usageLimit', 'isActive']), { new: true, runValidators: true });
  if (!voucher) throw new ApiError(404, 'Không tìm thấy voucher');
  return voucher;
}
export async function archiveVoucher(voucherId) { return updateVoucher(voucherId, { isActive: false }); }

const toInventoryItem = (product) => ({
  product: { _id: product._id, name: product.name, unit: product.unit, isActive: product.isActive, images: product.images || [] },
  quantity: product.stock,
  lowStockAt: product.lowStockAt ?? 5
});

export async function listInventory() {
  const products = await Product.find().select({ name: 1, stock: 1, unit: 1, isActive: 1, lowStockAt: 1, images: { $slice: 1 } }).sort({ stock: 1, name: 1 }).lean();
  return products.map(toInventoryItem);
}

// Điều chỉnh tồn kho: cộng (nhập) hoặc trừ (xuất) một lượng, không bao giờ ghi đè con số,
// để không đè lên phần đơn hàng vừa trừ cùng lúc (ADR 0001).
export async function adjustStock(productId, { adjustment, lowStockAt } = {}) {
  id(productId, 'Mã sản phẩm');
  const delta = adjustment === undefined || adjustment === '' ? 0 : Number(adjustment);
  if (!Number.isInteger(delta)) throw new ApiError(400, 'Lượng điều chỉnh phải là số nguyên');
  if (delta === 0 && lowStockAt === undefined) throw new ApiError(400, 'Không có thay đổi tồn kho');

  const update = {};
  if (delta !== 0) update.$inc = { stock: delta };
  if (lowStockAt !== undefined) update.$set = { lowStockAt: assertThreshold(lowStockAt) };

  const filter = { _id: productId, ...(delta < 0 ? { stock: { $gte: -delta } } : {}) };
  const product = await Product.findOneAndUpdate(filter, update, { new: true, runValidators: true }).select({ name: 1, stock: 1, unit: 1, isActive: 1, lowStockAt: 1, images: { $slice: 1 } }).lean();
  if (!product) {
    const exists = await Product.exists({ _id: productId });
    if (!exists) throw new ApiError(404, 'Không tìm thấy sản phẩm');
    throw new ApiError(409, 'Không thể xuất nhiều hơn số lượng đang tồn kho');
  }
  return toInventoryItem(product);
}
