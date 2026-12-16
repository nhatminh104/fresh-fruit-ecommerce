import Order from '../orders/order.model.js';
import Product from '../products/product.model.js';
import { DEFAULT_LOW_STOCK_AT, PREPAID_METHODS } from '../../config/businessRules.js';
import { activeCategoryIds, isSellable, sellableFilter } from '../products/sellable.js';
import Review from '../reviews/review.model.js';
import Contact from '../contacts/contact.model.js';
import { NOT_DELETED } from '../users/user.status.js';
import User from '../users/user.model.js';
import { lowStockFilter } from './admin.helpers.js';

// Đơn tính vào Doanh thu: đã thanh toán và chưa hủy (COD được đánh dấu đã thanh toán khi giao).
const REVENUE_MATCH = { status: { $ne: 'cancelled' }, paymentStatus: 'paid' };
// Doanh thu tính vào ngày đơn được thanh toán (GLOSSARY: Doanh thu); đơn cũ chưa có paidAt thì lấy ngày tạo.
const PAID_AT = { $ifNull: ['$paidAt', '$createdAt'] };
const paidSince = (since) => ({ ...REVENUE_MATCH, $expr: { $gte: [PAID_AT, since] } });
// "Chờ xác nhận" mà Admin xác nhận được: bỏ đơn Thanh toán mock chưa trả tiền (Admin chưa được xác nhận đơn đó).
const CONFIRMABLE_PENDING = { status: 'pending', $nor: [{ paymentMethod: { $in: PREPAID_METHODS }, paymentStatus: { $ne: 'paid' } }] };

// Cửa hàng ở Việt Nam (UTC+7, không đổi giờ): tháng/ngày trên Dashboard tính theo giờ Việt Nam.
const SHOP_TIMEZONE = 'Asia/Ho_Chi_Minh';
const SHOP_UTC_OFFSET_MS = 7 * 60 * 60 * 1000;
export function shopMonthStart(monthsBack = 0, now = new Date()) {
  const local = new Date(now.getTime() + SHOP_UTC_OFFSET_MS);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() - monthsBack, 1) - SHOP_UTC_OFFSET_MS);
}

export async function counters() {
  const [pendingOrders, lowStockCount, openContacts] = await Promise.all([
    Order.countDocuments(CONFIRMABLE_PENDING),
    lowStockFilter().then((filter) => Product.countDocuments(filter)),
    Contact.countDocuments({ repliedAt: { $exists: false } })
  ]);
  return { pendingOrders, lowStockCount, openContacts };
}

export async function dashboard() {
  const sixMonthsAgo = shopMonthStart(5);
  const monthStart = shopMonthStart(0);
  const [lowStockMatch, sellableMatch, activeIds] = await Promise.all([lowStockFilter(), sellableFilter(), activeCategoryIds()]);

  const [users, customers, pendingOrders, products, orders, revenue, ordersByStatus, ordersByPayment, monthlyRevenue, dailyRevenue, topProducts, lowStock, lowStockProducts, recentOrders, latestReviews] = await Promise.all([
    User.countDocuments(NOT_DELETED),
    User.countDocuments({ role: 'customer', ...NOT_DELETED }),
    Order.countDocuments(CONFIRMABLE_PENDING),
    Product.countDocuments(sellableMatch),
    Order.countDocuments(),
    Order.aggregate([{ $match: REVENUE_MATCH }, { $group: { _id: null, total: { $sum: '$totalAmount' } } }]),
    Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Order.aggregate([
      { $match: REVENUE_MATCH },
      { $group: { _id: '$paymentMethod', count: { $sum: 1 }, total: { $sum: '$totalAmount' } } }
    ]),
    Order.aggregate([
      { $match: paidSince(sixMonthsAgo) },
      { $group: { _id: { $dateToString: { format: '%Y-%m', date: PAID_AT, timezone: SHOP_TIMEZONE } }, total: { $sum: '$totalAmount' }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } }
    ]),
    Order.aggregate([
      { $match: paidSince(monthStart) },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: PAID_AT, timezone: SHOP_TIMEZONE } }, total: { $sum: '$totalAmount' }, count: { $sum: 1 } } },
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
            { $lookup: { from: 'products', localField: '_id', foreignField: '_id', as: 'product', pipeline: [{ $project: { images: { $slice: ['$images', 1] }, price: 1, unit: 1, slug: 1, isActive: 1, category: 1 } }] } },
            { $set: { product: { $first: '$product' } } },
            { $project: { name: 1, quantity: 1, revenue: 1, image: { $first: '$product.images' }, price: '$product.price', unit: '$product.unit', slug: '$product.slug', product: { isActive: 1, category: 1 } } }
          ]
        }
      }
    ]),
    Product.countDocuments(lowStockMatch),
    Product.find(lowStockMatch).sort({ stock: 1, name: 1 }).limit(5).select({ name: 1, stock: 1, lowStockAt: 1, images: { $slice: 1 } }).lean(),
    Order.find().sort({ createdAt: -1 }).limit(5).populate('user', 'fullName email').select('orderCode status paymentStatus totalAmount createdAt user').lean(),
    Review.find().sort({ createdAt: -1 }).limit(4).populate('user', 'fullName').populate('product', 'name images').select('rating comment isHidden createdAt user product').lean()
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
    // revenue của từng sản phẩm là doanh số (giá × số lượng, trước Giảm giá voucher); sellable=false: đã ngừng bán.
    topProducts: topProducts[0].top.map(({ product, ...item }) => ({ ...item, sellable: Boolean(product) && isSellable(product, activeIds) })),
    totalSold: topProducts[0].total[0]?.quantity || 0,
    lowStockCount: lowStock,
    lowStockProducts: lowStockProducts.map((p) => ({ ...p, lowStockAt: p.lowStockAt ?? DEFAULT_LOW_STOCK_AT })),
    recentOrders,
    latestReviews
  };
}
