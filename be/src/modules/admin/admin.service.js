import mongoose from 'mongoose';
import Category from '../categories/category.model.js';
import Inventory from '../inventory/inventory.model.js';
import Order from '../orders/order.model.js';
import Product from '../products/product.model.js';
import Review from '../reviews/review.model.js';
import User from '../users/user.model.js';
import Voucher from '../vouchers/voucher.model.js';
import Payment from '../payments/payment.model.js';
import { ApiError } from '../../utils/ApiError.js';
import { cancelOrder } from '../orders/order.service.js';

const id = (value, label = 'Id') => {
  if (!mongoose.isValidObjectId(value)) throw new ApiError(400, `${label} is invalid`);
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
  const item = await Model.findById(id(value, `${label} id`)).lean();
  if (!item) throw new ApiError(404, `${label} not found`);
  return item;
};

export async function dashboard() {
  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
  sixMonthsAgo.setDate(1);
  sixMonthsAgo.setHours(0, 0, 0, 0);

  const [users, products, orders, revenue, ordersByStatus, ordersByPayment, monthlyRevenue, topProducts, lowStock, recentOrders] = await Promise.all([
    User.countDocuments(),
    Product.countDocuments({ isActive: true }),
    Order.countDocuments(),
    Order.aggregate([{ $match: { status: { $ne: 'cancelled' }, paymentStatus: { $ne: 'refunded' }, $or: [{ status: 'delivered' }, { paymentStatus: 'paid' }] } }, { $group: { _id: null, total: { $sum: '$totalAmount' } } }]),
    Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Order.aggregate([
      { $match: { status: { $ne: 'cancelled' }, paymentStatus: { $ne: 'refunded' }, $or: [{ status: 'delivered' }, { paymentStatus: 'paid' }] } },
      { $group: { _id: '$paymentMethod', count: { $sum: 1 }, total: { $sum: '$totalAmount' } } }
    ]),
    Order.aggregate([
      // Cùng quy tắc doanh thu với KPI: loại cancelled/refunded và chỉ tính đơn đã giao hoặc đã thanh toán
      { $match: { createdAt: { $gte: sixMonthsAgo }, status: { $ne: 'cancelled' }, paymentStatus: { $ne: 'refunded' }, $or: [{ status: 'delivered' }, { paymentStatus: 'paid' }] } },
      { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, total: { $sum: '$totalAmount' }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } }
    ]),
    Order.aggregate([
      { $match: { status: { $ne: 'cancelled' }, paymentStatus: { $ne: 'refunded' }, $or: [{ status: 'delivered' }, { paymentStatus: 'paid' }] } },
      { $unwind: '$items' },
      { $group: { _id: '$items.product', name: { $first: '$items.productName' }, quantity: { $sum: '$items.quantity' }, revenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } } } },
      { $sort: { quantity: -1 } },
      { $limit: 5 }
    ]),
    Inventory.aggregate([{ $match: { $expr: { $lte: ['$quantity', '$lowStockAt'] } } }, { $count: 'count' }]),
    Order.find().sort({ createdAt: -1 }).limit(5).populate('user', 'fullName email').select('orderCode status paymentStatus totalAmount createdAt user').lean()
  ]);

  return {
    users,
    products,
    orders,
    revenue: revenue[0]?.total || 0,
    ordersByStatus: ordersByStatus.map((s) => ({ status: s._id, count: s.count })),
    ordersByPayment: ordersByPayment.map((p) => ({ method: p._id, count: p.count, total: p.total })),
    monthlyRevenue,
    topProducts,
    lowStockCount: lowStock[0]?.count || 0,
    recentOrders
  };
}

export const listProducts = () => Product.find().populate('category', 'name slug').sort({ createdAt: -1 }).lean();
export const getProduct = (productId) => findOr404(Product, productId, 'Product');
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
  await assertCategoryExists(payload.category);
  const product = await Product.create(pick(payload, ['name', 'slug', 'description', 'category', 'price', 'originalPrice', 'unit', 'origin', 'images', 'stock', 'soldCount', 'isFeatured', 'isActive']));
  const lowStockAt = payload.lowStockAt !== undefined ? Number(payload.lowStockAt) : 5;
  await Inventory.findOneAndUpdate(
    { product: product._id },
    { $set: { quantity: product.stock, lowStockAt: Number.isInteger(lowStockAt) && lowStockAt >= 0 ? lowStockAt : 5 } },
    { upsert: true }
  );
  return product;
}
export async function updateProduct(productId, payload) {
  if (payload.stock !== undefined) {
    const stock = Number(payload.stock);
    if (!Number.isInteger(stock) || stock < 0) throw new ApiError(400, 'Tồn kho phải là số nguyên không âm');
  }
  await assertCategoryExists(payload.category);
  const product = await Product.findByIdAndUpdate(id(productId, 'Product id'), toUpdate(payload, ['name', 'slug', 'description', 'category', 'price', 'originalPrice', 'unit', 'origin', 'images', 'stock', 'isFeatured', 'isActive']), { new: true, runValidators: true });
  if (!product) throw new ApiError(404, 'Product not found');
  if (payload.stock !== undefined) {
    await Inventory.findOneAndUpdate(
      { product: product._id },
      { $set: { quantity: product.stock } },
      { upsert: true }
    );
  }
  return product;
}
export async function archiveProduct(productId) {
  return updateProduct(productId, { isActive: false });
}

export const listCategories = () => Category.find().sort({ name: 1 }).lean();
export const getCategory = (categoryId) => findOr404(Category, categoryId, 'Category');
export async function createCategory(payload) { return Category.create(pick(payload, ['name', 'slug', 'description', 'image', 'isActive'])); }
export async function updateCategory(categoryId, payload) {
  const category = await Category.findByIdAndUpdate(id(categoryId, 'Category id'), toUpdate(payload, ['name', 'slug', 'description', 'image', 'isActive']), { new: true, runValidators: true });
  if (!category) throw new ApiError(404, 'Category not found');
  return category;
}
export async function archiveCategory(categoryId) { return updateCategory(categoryId, { isActive: false }); }

export const listOrders = () => Order.find().populate('user', 'fullName email').sort({ createdAt: -1 }).lean();
export async function getOrder(orderId) { const order = await Order.findById(id(orderId, 'Order id')).populate('user', 'fullName email').lean(); if (!order) throw new ApiError(404, 'Order not found'); return order; }
export async function updateOrder(orderId, status) {
  if (status === 'cancelled') return cancelOrder({ orderId });
  const order = await Order.findById(id(orderId, 'Order id'));
  if (!order) throw new ApiError(404, 'Order not found');
  if (!Object.keys(Order.allowedTransitions).includes(status) || !Order.allowedTransitions[order.status].includes(status)) throw new ApiError(400, 'Invalid order status transition');
  order.status = status;
  if (status === 'delivered' && order.paymentMethod === 'cod') {
    order.paymentStatus = 'paid';
    await order.save();
    // COD có thể chưa từng tạo Payment doc -> upsert để Order/Payment luôn nhất quán
    await Payment.findOneAndUpdate(
      { order: order._id },
      {
        $set: { status: 'paid' },
        $setOnInsert: { order: order._id, method: 'cod', amount: order.totalAmount }
      },
      { upsert: true, new: true }
    );
  } else {
    await order.save();
  }
  return order;
}

export const listUsers = () => User.find().sort({ createdAt: -1 }).lean();
export async function getUser(userId) { const user = await User.findById(id(userId, 'User id')).lean(); if (!user) throw new ApiError(404, 'User not found'); return user; }
export async function updateUser(userId, payload, actorId) {
  const set = pick(payload, ['fullName', 'phone', 'role', 'status']);
  if (actorId && String(userId) === String(actorId) && (set.role !== undefined || set.status !== undefined)) {
    throw new ApiError(400, 'Không thể tự thay đổi vai trò hoặc trạng thái tài khoản của chính mình');
  }
  const target = await User.findById(id(userId, 'User id')).lean();
  if (!target) throw new ApiError(404, 'User not found');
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
  const user = await User.findByIdAndUpdate(id(userId, 'User id'), { $set: set }, { new: true, runValidators: true });
  if (!user) throw new ApiError(404, 'User not found');
  return user;
}

export const listReviews = () => Review.find().populate('user', 'fullName email').populate('product', 'name').sort({ createdAt: -1 }).lean();
const parseBoolean = (value) => {
  if (value === true || value === 'true') return true;
  if (value === false || value === 'false') return false;
  return undefined;
};

export async function updateReview(reviewId, isApproved) {
  const approved = parseBoolean(isApproved);
  if (approved === undefined) throw new ApiError(400, 'Trạng thái duyệt phải là true hoặc false');
  const review = await Review.findByIdAndUpdate(id(reviewId, 'Review id'), { $set: { isApproved: approved } }, { new: true });
  if (!review) throw new ApiError(404, 'Review not found');
  return review;
}
export async function deleteReview(reviewId) { const result = await Review.findByIdAndDelete(id(reviewId, 'Review id')); if (!result) throw new ApiError(404, 'Review not found'); return { deleted: true }; }

export const listVouchers = () => Voucher.find().sort({ createdAt: -1 }).lean();
export const getVoucher = (voucherId) => findOr404(Voucher, voucherId, 'Voucher');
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
  const existing = await Voucher.findById(id(voucherId, 'Voucher id')).lean();
  if (!existing) throw new ApiError(404, 'Voucher not found');
  assertVoucherRules({ ...existing, ...pick(payload, ['discountType', 'discountValue', 'startDate', 'endDate']) });
  if (payload.usageLimit !== undefined && !isEmpty(payload.usageLimit)) {
    const limit = Number(payload.usageLimit);
    if (!Number.isInteger(limit) || limit < 1) throw new ApiError(400, 'Giới hạn lượt dùng phải là số nguyên >= 1');
    if (limit < (existing.usedCount || 0)) throw new ApiError(400, `Không thể giảm giới hạn xuống dưới số lượt đã dùng (${existing.usedCount})`);
  }
  const voucher = await Voucher.findByIdAndUpdate(id(voucherId, 'Voucher id'), toUpdate(payload, ['code', 'description', 'discountType', 'discountValue', 'minOrderValue', 'maxDiscount', 'startDate', 'endDate', 'usageLimit', 'isActive']), { new: true, runValidators: true });
  if (!voucher) throw new ApiError(404, 'Voucher not found');
  return voucher;
}
export async function archiveVoucher(voucherId) { return updateVoucher(voucherId, { isActive: false }); }

export async function listInventory() {
  const [products, settings] = await Promise.all([
    Product.find().select('name stock unit isActive').sort({ stock: 1 }).lean(),
    Inventory.find().select('product lowStockAt').lean()
  ]);
  const thresholds = new Map(settings.map((item) => [String(item.product), item.lowStockAt]));
  return products.map((product) => ({ product, quantity: product.stock, lowStockAt: thresholds.get(String(product._id)) || 5 }));
}
export async function updateInventory(productId, quantity, lowStockAt) {
  id(productId, 'Product id');
  if (!Number.isInteger(Number(quantity)) || Number(quantity) < 0) throw new ApiError(400, 'Inventory quantity must be a non-negative integer');
  const productBefore = await Product.findById(productId).select('stock');
  if (!productBefore) throw new ApiError(404, 'Product not found');
  const current = lowStockAt === undefined ? await Inventory.findOne({ product: productId }).select('lowStockAt').lean() : null;
  const threshold = lowStockAt === undefined ? current?.lowStockAt ?? 5 : Number(lowStockAt);
  if (!Number.isInteger(threshold) || threshold < 0) throw new ApiError(400, 'Low-stock threshold must be a non-negative integer');
  const product = await Product.findByIdAndUpdate(productId, { $set: { stock: Number(quantity) } }, { new: true, runValidators: true });
  if (!product) throw new ApiError(404, 'Product not found');
  try {
    return await Inventory.findOneAndUpdate({ product: productId }, { $set: { quantity: Number(quantity), lowStockAt: threshold } }, { upsert: true, new: true, runValidators: true }).populate('product', 'name stock unit');
  } catch (error) {
    await Product.updateOne({ _id: productId }, { $set: { stock: productBefore.stock } });
    throw error;
  }
}
