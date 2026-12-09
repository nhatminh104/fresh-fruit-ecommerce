import Product from './product.model.js';
import Category from '../categories/category.model.js';
import Review from '../reviews/review.model.js';
import mongoose from 'mongoose';
import { ApiError } from '../../utils/ApiError.js';
import { sellableFilter } from './sellable.js';
// Query lặp key (?a=1&a=2) thành mảng; chỉ nhận giá trị chuỗi.
const text = (value) => (typeof value === 'string' ? value.trim() : undefined);

// Điểm đánh giá tính lúc đọc, chỉ từ Đánh giá đang hiển thị (chưa bị Admin ẩn): { average (1 chữ số thập phân), count }.
// Sản phẩm chưa có đánh giá nhận { average: null, count: 0 }.
async function withRatings(products) {
  if (!products.length) return products;
  const stats = await Review.aggregate([
    { $match: { product: { $in: products.map((item) => item._id) }, isHidden: { $ne: true } } },
    { $group: { _id: '$product', average: { $avg: '$rating' }, count: { $sum: 1 } } }
  ]);
  const byProduct = new Map(stats.map((row) => [String(row._id), row]));
  return products.map((item) => {
    const row = byProduct.get(String(item._id));
    return { ...item, rating: row ? { average: Math.round(row.average * 10) / 10, count: row.count } : { average: null, count: 0 } };
  });
}

export async function listProducts(query = {}) {
  const search = text(query.search);
  const category = text(query.category);
  const minPrice = text(query.minPrice);
  const maxPrice = text(query.maxPrice);
  const sort = text(query.sort) || 'newest';
  const featured = text(query.featured);
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 12, 1), 50);
  const filter = { isActive: true };
  if (category) { const categoryDoc = await Category.findOne({ $or: [{ slug: category }, ...(category.match?.(/^[a-f\d]{24}$/i) ? [{ _id: category }] : [])], isActive: true }).select('_id').lean(); if (!categoryDoc) return { items: [], pagination: { page: Math.max(Number(page) || 1, 1), limit: Math.min(Math.max(Number(limit) || 12, 1), 50), total: 0, totalPages: 0 } }; filter.category = categoryDoc._id; }
  if (search) filter.$text = { $search: search };
  const min = minPrice === undefined || minPrice === '' ? undefined : Number(minPrice);
  const max = maxPrice === undefined || maxPrice === '' ? undefined : Number(maxPrice);
  if ([min, max].some((value) => value !== undefined && (!Number.isFinite(value) || value < 0))) throw new ApiError(400, 'Khoảng giá không hợp lệ');
  if (min !== undefined && max !== undefined && min > max) throw new ApiError(400, 'Giá tối thiểu không được lớn hơn giá tối đa');
  if (min !== undefined || max !== undefined) { filter.price = {}; if (min !== undefined) filter.price.$gte = min; if (max !== undefined) filter.price.$lte = max; }
  if (featured === 'true') filter.isFeatured = true;
  const sortMap = { newest: { createdAt: -1 }, price_asc: { price: 1, createdAt: -1 }, price_desc: { price: -1, createdAt: -1 }, popular: { soldCount: -1, createdAt: -1 } };
  // Không lọc theo một danh mục cụ thể: chỉ lấy sản phẩm thuộc danh mục đang bật.
  if (!filter.category) Object.assign(filter, await sellableFilter());
  const [items, total] = await Promise.all([Product.find(filter).populate('category', 'name slug').sort(sortMap[sort] || sortMap.newest).skip((page - 1) * limit).limit(limit).lean(), Product.countDocuments(filter)]);
  return { items: await withRatings(items), pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}
export async function findProduct(identifier) { const filter = await sellableFilter(); if (mongoose.isValidObjectId(identifier)) filter._id = identifier; else filter.slug = String(identifier).toLowerCase(); const product = await Product.findOne(filter).populate('category', 'name slug').lean(); return product ? (await withRatings([product]))[0] : null; }
