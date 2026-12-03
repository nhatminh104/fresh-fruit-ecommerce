// Đơn hàng lịch sử demo trải đều 6 tháng gần nhất để biểu đồ doanh thu admin có dữ liệu theo thời gian.
// Chạy: npm --prefix be run seed:history  (chạy sau seed:demo; idempotent theo idempotencyKey `demo-history-*`)
// Đơn được ghi lùi ngày nên không đi qua Checkout (Checkout luôn lấy giỏ hàng hiện tại và ngày hiện tại).
// Giá, phí ship và bản chụp sản phẩm/địa chỉ tính đúng như Checkout. Hàng của đơn cũ coi như đã nhập bù,
// nên chỉ tăng soldCount, không trừ tồn kho hiện tại.
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { connectDatabase, closeDatabase } from '../src/config/database.js';
import User from '../src/modules/users/user.model.js';
import Product from '../src/modules/products/product.model.js';
import Address from '../src/modules/addresses/address.model.js';
import Order from '../src/modules/orders/order.model.js';
import Payment from '../src/modules/payments/payment.model.js';
import { priceOrder } from '../src/modules/orders/pricing.js';

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(here, '../../.env') });
dotenv.config({ path: path.resolve(here, '../.env') });

// Doanh thu mục tiêu (đơn đã giao) cho từng tháng tính lùi từ tháng hiện tại: lên xuống tự nhiên.
// Tháng này và 5 tháng trước: đúng 6 tháng biểu đồ Dashboard hiển thị.
const MONTH_TARGETS = [1_200_000, 600_000, 3_700_000, 4_400_000, 3_100_000, 3_800_000];

// PRNG cố định để mỗi lần chạy trên DB trống cho cùng kết quả.
let seed = 20261203;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const pick = (list) => list[Math.floor(rand() * list.length)];

const addressFields = ['recipientName', 'phone', 'province', 'district', 'ward', 'streetAddress'];

async function main() {
  await connectDatabase();
  const customers = await User.find({ email: /^khach\d+@freshfruit\.local$/ }).select('_id').lean();
  if (!customers.length) throw new Error('Chưa có khách demo: chạy seed:demo trước');
  const addresses = new Map();
  for (const a of await Address.find({ user: { $in: customers.map((c) => c._id) } }).sort({ isDefault: -1 }).lean()) {
    if (!addresses.has(String(a.user))) addresses.set(String(a.user), Object.fromEntries(addressFields.map((f) => [f, a[f]])));
  }
  const buyers = customers.filter((c) => addresses.has(String(c._id)));
  const products = await Product.find({ isActive: true }).select('name images unit price').lean();

  const now = new Date();
  const stats = { created: 0, existing: 0, cancelled: 0 };
  for (const [back, target] of MONTH_TARGETS.entries()) {
    const year = now.getFullYear();
    const month = now.getMonth() - back;
    const first = new Date(year, month, 1);
    // Tháng hiện tại: chỉ ghi đến hôm qua để không có đơn ở tương lai.
    const lastDay = back === 0 ? Math.max(1, now.getDate() - 1) : new Date(year, month + 1, 0).getDate();
    const label = `${first.getFullYear()}-${String(first.getMonth() + 1).padStart(2, '0')}`;
    let total = 0;
    for (let n = 1; total < target; n++) {
      // Khoảng 1/8 đơn bị hủy (không tính doanh thu) cho giống thực tế.
      const cancelled = n % 8 === 0;
      const key = `demo-history-${label}-${String(n).padStart(2, '0')}`;
      const user = buyers[(n + back * 3) % buyers.length];
      const day = 1 + Math.floor(rand() * lastDay);
      const createdAt = new Date(first.getFullYear(), first.getMonth(), day, 8 + Math.floor(rand() * 12), Math.floor(rand() * 60));

      const chosen = [...new Set(Array.from({ length: 1 + Math.floor(rand() * 3) }, () => pick(products)))];
      const items = chosen.map((p) => {
        const quantity = 1 + Math.floor(rand() * 2);
        return { product: p._id, productName: p.name, image: p.images?.[0], unit: p.unit, price: p.price, quantity, subtotal: p.price * quantity };
      });
      const subtotal = items.reduce((s, i) => s + i.subtotal, 0);
      const { discountAmount, shippingFee, totalAmount } = priceOrder(subtotal, null);
      if (!cancelled) total += totalAmount;

      const paymentMethod = rand() < 0.45 ? 'mock' : 'cod';
      if (await Order.exists({ user: user._id, idempotencyKey: key })) { stats.existing++; continue; }
      const updatedAt = new Date(createdAt.getTime() + (cancelled ? 2 : 48) * 3600_000);
      const order = new Order({
        orderCode: `FF-${createdAt.getTime()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
        user: user._id, idempotencyKey: key, items, shippingAddress: addresses.get(String(user._id)),
        subtotal, discountAmount, shippingFee, totalAmount, paymentMethod,
        paymentStatus: cancelled ? (paymentMethod === 'mock' ? 'refunded' : 'pending') : 'paid',
        status: cancelled ? 'cancelled' : 'delivered',
        ...(cancelled ? { cancelledAt: updatedAt } : {}),
        createdAt, updatedAt
      });
      await order.save({ timestamps: false });
      const refund = order.paymentStatus === 'refunded' ? { refundedAt: updatedAt, refundedAmount: totalAmount } : {};
      await new Payment({ order: order._id, method: paymentMethod, status: order.paymentStatus, amount: totalAmount, ...refund, createdAt, updatedAt }).save({ timestamps: false });
      if (!cancelled) await Product.bulkWrite(items.map((i) => ({ updateOne: { filter: { _id: i.product }, update: { $inc: { soldCount: i.quantity } } } })));
      stats.created++;
      if (cancelled) stats.cancelled++;
    }
    console.log(`${label}: doanh thu ~${total.toLocaleString('vi-VN')} đ`);
  }
  console.log(JSON.stringify(stats));
}

try { await main(); } catch (error) { console.error('History seed failed:', error); process.exitCode = 1; } finally { await closeDatabase(); }
