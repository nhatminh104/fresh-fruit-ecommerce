import mongoose from 'mongoose';
import Cart from './cart.model.js';
import Product from '../products/product.model.js';
import { ApiError } from '../../utils/ApiError.js';
import { activeCategoryIds, isSellable, sellableFilter } from '../products/sellable.js';
import { quantityLimitError } from '../orders/checkout.rules.js';
import { maxQuantityFor } from '../../config/businessRules.js';

// Giỏ kèm thông tin sản phẩm. product.sellable = sản phẩm đang bật và thuộc danh mục đang bật,
// để giao diện đánh dấu dòng "ngừng bán" trước khi checkout.
// Dòng của sản phẩm đã bị xóa hẳn (thêm vào giỏ đúng lúc Admin xóa) được gỡ luôn: để lại thì khách không thấy
// trên giao diện mà checkout vẫn bị từ chối.
async function removeDeletedProducts(userId) {
  const raw = await Cart.findOne({ user: userId }).select('items.product').lean();
  const ids = (raw?.items || []).map((item) => item.product);
  const existing = new Set((await Product.distinct('_id', { _id: { $in: ids } })).map(String));
  await Cart.updateOne({ user: userId }, { $pull: { items: { product: { $in: ids.filter((id) => !existing.has(String(id))) } } } });
}

async function cartQuery(userId) {
  const cart = await Cart.findOne({ user: userId }).populate({ path: 'items.product', select: 'name price unit images stock isActive category' }).lean();
  if (!cart?.items?.length) return cart;
  if (cart.items.some((item) => !item.product)) {
    await removeDeletedProducts(userId);
    cart.items = cart.items.filter((item) => item.product);
  }
  const activeIds = await activeCategoryIds();
  cart.items = cart.items.map((item) => ({ ...item, product: { ...item.product, sellable: isSellable(item.product, activeIds) } }));
  return cart;
}

export async function getCart(userId) {
  const cart = await cartQuery(userId);
  return cart || { user: userId, items: [] };
}

function validateProductId(productId) {
  if (!mongoose.isValidObjectId(productId)) {
    throw new ApiError(400, 'Sản phẩm không hợp lệ');
  }
}

async function getAvailableProduct(productId) {
  validateProductId(productId);
  const product = await Product.findOne(await sellableFilter({ _id: productId })).lean();
  if (!product) {
    throw new ApiError(404, 'Sản phẩm không còn kinh doanh');
  }
  return product;
}

function validateQuantity(quantity) {
  const value = Number(quantity);
  if (!Number.isInteger(value) || value < 1) {
    throw new ApiError(400, 'Số lượng phải là số nguyên dương');
  }
  return value;
}

const cartLimitError = (product) => quantityLimitError(product, { stockStatus: 400 });

// Thêm vào giỏ bằng cập nhật nguyên tử: cộng dồn nếu đã có dòng (chỉ khi tổng không vượt giới hạn),
// push nếu chưa có (điều kiện $ne chặn dòng trùng khi nhiều request chạy song song).
// Request khác chen vào giữa (vừa push dòng, vừa tạo giỏ) thì thử lại.
export async function addItem(userId, productId, quantity = 1) {
  const product = await getAvailableProduct(productId);
  const amount = validateQuantity(quantity);
  const max = maxQuantityFor(product.stock);
  if (amount > max) throw cartLimitError(product);

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const incremented = await Cart.updateOne(
      { user: userId, items: { $elemMatch: { product: product._id, quantity: { $lte: max - amount } } } },
      { $inc: { 'items.$.quantity': amount } }
    );
    if (incremented.modifiedCount === 1) return cartQuery(userId);

    const line = await Cart.findOne({ user: userId, 'items.product': product._id }, { 'items.$': 1 }).lean();
    if (line) {
      // Dòng đã có: chỉ báo lỗi khi cộng thêm thật sự vượt giới hạn; còn không thì dòng vừa được request khác tạo, thử $inc lại.
      if (line.items[0].quantity > max - amount) throw cartLimitError(product);
      continue;
    }

    try {
      const pushed = await Cart.updateOne(
        { user: userId, 'items.product': { $ne: product._id } },
        { $push: { items: { product: product._id, quantity: amount } } },
        { upsert: true }
      );
      if (pushed.modifiedCount === 1 || pushed.upsertedCount === 1) return cartQuery(userId);
    } catch (error) {
      // Upsert trùng giỏ (unique user) khi hai request cùng tạo giỏ: thử lại để đi nhánh $inc/$push.
      if (error?.code !== 11000) throw error;
    }
  }
  throw new ApiError(409, 'Giỏ hàng đang được cập nhật, vui lòng thử lại');
}

// Tăng số lượng phải trong giới hạn; giảm thì luôn được (dòng đang vượt Tồn kho vì kho vừa giảm
// vẫn phải giảm dần được về mức hợp lệ thay vì kẹt ở số cũ).
export async function updateItem(userId, productId, quantity) {
  const product = await getAvailableProduct(productId);
  const amount = validateQuantity(quantity);
  const withinLimit = amount <= maxQuantityFor(product.stock);
  const result = await Cart.updateOne(
    { user: userId, items: { $elemMatch: { product: product._id, ...(withinLimit ? {} : { quantity: { $gt: amount } }) } } },
    { $set: { 'items.$.quantity': amount } }
  );
  if (!withinLimit && result.matchedCount !== 1 && await Cart.exists({ user: userId, 'items.product': product._id })) {
    throw cartLimitError(product);
  }
  if (result.matchedCount !== 1) {
    if (!(await Cart.exists({ user: userId }))) return getCart(userId);
    throw new ApiError(404, 'Sản phẩm không có trong giỏ hàng');
  }
  return cartQuery(userId);
}

export async function removeItem(userId, productId) {
  validateProductId(productId);
  await Cart.updateOne({ user: userId }, { $pull: { items: { product: productId } } });
  return getCart(userId);
}

export async function clearCart(userId) {
  await Cart.findOneAndUpdate({ user: userId }, { $set: { items: [] } }, { upsert: true });
  return getCart(userId);
}
