import Address from './address.model.js';
import { lockUsers } from '../users/user.lock.js';
import { inTransaction } from '../../utils/transaction.js';

const WRITABLE_FIELDS = ['recipientName', 'phone', 'province', 'ward', 'streetAddress', 'isDefault'];
const pickWritable = (data = {}) => Object.fromEntries(WRITABLE_FIELDS.filter((field) => data[field] !== undefined).map((field) => [field, data[field]]));

// Mọi thay đổi sổ địa chỉ chạy trong transaction và khóa document User của khách trước:
// hai request cùng lúc của một khách (vd: tạo hai địa chỉ đầu tiên) chạy tuần tự,
// nên sổ luôn có đúng một địa chỉ mặc định.
const lockAddressBook = (userId, session) => lockUsers({ _id: userId }, session);

export const listAddresses = (userId) => Address.find({ user: userId }).sort({ isDefault: -1, createdAt: -1 }).lean();

// Sổ không còn địa chỉ mặc định nào thì chọn địa chỉ mới nhất làm mặc định (GLOSSARY: Sổ địa chỉ có một địa chỉ mặc định).
// avoidId: ưu tiên địa chỉ khác địa chỉ này (địa chỉ vừa bị bỏ cờ); chỉ chọn lại nó khi sổ chỉ còn mỗi nó.
async function ensureDefault(userId, session, avoidId = null) {
  if (await Address.exists({ user: userId, isDefault: true }).session(session)) return;
  const newestFirst = { createdAt: -1 };
  const candidate =
    (avoidId && (await Address.findOne({ user: userId, _id: { $ne: avoidId } }).sort(newestFirst).session(session))) ||
    (await Address.findOne({ user: userId }).sort(newestFirst).session(session));
  if (candidate) await Address.updateOne({ _id: candidate._id }, { $set: { isDefault: true } }, { session });
}

export async function createAddress(data) {
  const payload = pickWritable(data);
  return inTransaction(async (session) => {
    await lockAddressBook(data.user, session);
    // Địa chỉ đầu tiên của sổ luôn là mặc định.
    const isFirst = !(await Address.exists({ user: data.user }).session(session));
    if (isFirst) payload.isDefault = true;
    if (payload.isDefault) await Address.updateMany({ user: data.user }, { $set: { isDefault: false } }, { session });
    const [address] = await Address.create([{ ...payload, user: data.user }], { session });
    return address;
  });
}

export async function updateAddress(userId, addressId, data) {
  const payload = pickWritable(data);
  return inTransaction(async (session) => {
    await lockAddressBook(userId, session);
    const address = await Address.findOne({ _id: addressId, user: userId }).session(session);
    if (!address) return null;
    if (payload.isDefault) await Address.updateMany({ user: userId, _id: { $ne: addressId } }, { $set: { isDefault: false } }, { session });
    Object.assign(address, payload);
    // Chọn lại tỉnh/phường theo địa giới 2 cấp: bỏ Quận/Huyện cũ.
    if (payload.province !== undefined) address.district = undefined;
    await address.save({ session });
    // Bỏ cờ mặc định: chuyển cho địa chỉ khác; nếu đây là địa chỉ duy nhất thì nó vẫn là mặc định.
    await ensureDefault(userId, session, addressId);
    return Address.findById(addressId).session(session);
  });
}

export async function deleteAddress(userId, addressId) {
  return inTransaction(async (session) => {
    await lockAddressBook(userId, session);
    const deleted = await Address.findOneAndDelete({ user: userId, _id: addressId }, { session });
    if (deleted?.isDefault) await ensureDefault(userId, session);
    return deleted;
  });
}
