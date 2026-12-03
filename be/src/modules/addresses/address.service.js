import mongoose from 'mongoose';
import Address from './address.model.js';

const WRITABLE_FIELDS = ['recipientName', 'phone', 'province', 'district', 'ward', 'streetAddress', 'isDefault'];
const pickWritable = (data = {}) => Object.fromEntries(WRITABLE_FIELDS.filter((field) => data[field] !== undefined).map((field) => [field, data[field]]));

// Bỏ cờ mặc định của địa chỉ khác và ghi địa chỉ này trong cùng transaction: luôn tối đa một địa chỉ mặc định.
async function inTransaction(work) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => { result = await work(session); });
    return result;
  } finally {
    await session.endSession();
  }
}

export const listAddresses = (userId) => Address.find({ user: userId }).sort({ isDefault: -1, createdAt: -1 }).lean();

export async function createAddress(data) {
  const payload = pickWritable(data);
  return inTransaction(async (session) => {
    if (payload.isDefault) await Address.updateMany({ user: data.user }, { $set: { isDefault: false } }, { session });
    const [address] = await Address.create([{ ...payload, user: data.user }], { session });
    return address;
  });
}

export async function updateAddress(userId, addressId, data) {
  const payload = pickWritable(data);
  return inTransaction(async (session) => {
    const address = await Address.findOne({ _id: addressId, user: userId }).session(session);
    if (!address) return null;
    if (payload.isDefault) await Address.updateMany({ user: userId, _id: { $ne: addressId } }, { $set: { isDefault: false } }, { session });
    Object.assign(address, payload);
    await address.save({ session });
    return address;
  });
}

export const deleteAddress = (userId, addressId) => Address.findOneAndDelete({ user: userId, _id: addressId });
