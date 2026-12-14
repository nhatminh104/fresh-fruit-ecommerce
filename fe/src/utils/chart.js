import { ORDER_STATUS_LABEL, PAYMENT_METHOD } from '../constants/orderStatus';

// Toán cho biểu đồ SVG tự vẽ (không dùng thư viện).

const round = (n) => Math.round(n * 100) / 100;

// Tiếp tuyến monotone (Fritsch–Carlson): đường cong mượt nhưng không vượt quá
// giá trị hai đầu mỗi đoạn — không có "đỉnh ảo" và không tụt dưới 0 khi dữ liệu >= 0.
function monotoneTangents(points) {
  const n = points.length;
  const slopes = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = points[i + 1].x - points[i].x;
    slopes.push(dx === 0 ? 0 : (points[i + 1].y - points[i].y) / dx);
  }
  const tangents = new Array(n);
  tangents[0] = slopes[0];
  tangents[n - 1] = slopes[n - 2];
  for (let i = 1; i < n - 1; i++) {
    tangents[i] = slopes[i - 1] * slopes[i] <= 0 ? 0 : (slopes[i - 1] + slopes[i]) / 2;
  }
  for (let i = 0; i < n - 1; i++) {
    if (slopes[i] === 0) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
      continue;
    }
    const a = tangents[i] / slopes[i];
    const b = tangents[i + 1] / slopes[i];
    const s = a * a + b * b;
    if (s > 9) {
      const t = 3 / Math.sqrt(s);
      tangents[i] = t * a * slopes[i];
      tangents[i + 1] = t * b * slopes[i];
    }
  }
  return tangents;
}

// Trả về các đoạn Bezier bậc 3: [{ from, c1, c2, to }] — dùng để vẽ và để test.
export function monotoneSegments(points) {
  if (points.length < 2) return [];
  const m = monotoneTangents(points);
  const segments = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const h = (p1.x - p0.x) / 3;
    segments.push({
      from: p0,
      c1: { x: p0.x + h, y: p0.y + m[i] * h },
      c2: { x: p1.x - h, y: p1.y - m[i + 1] * h },
      to: p1,
    });
  }
  return segments;
}

// Chuỗi "d" cho <path> đường cong mượt đi qua mọi điểm.
export function smoothLinePath(points) {
  if (!points.length) return '';
  if (points.length === 1) return `M${round(points[0].x)},${round(points[0].y)}`;
  return monotoneSegments(points).reduce(
    (d, s) => `${d} C${round(s.c1.x)},${round(s.c1.y)} ${round(s.c2.x)},${round(s.c2.y)} ${round(s.to.x)},${round(s.to.y)}`,
    `M${round(points[0].x)},${round(points[0].y)}`
  );
}

// Vùng tô dưới đường cong, khép về đường đáy baseY.
export function smoothAreaPath(points, baseY) {
  if (points.length < 2) return '';
  const last = points[points.length - 1];
  return `${smoothLinePath(points)} L${round(last.x)},${round(baseY)} L${round(points[0].x)},${round(baseY)} Z`;
}

// Vạch trục Y "tròn số" (1, 2, 2.5, 5 × 10^k) từ 0 đến >= max.
export function niceTicks(max, count = 4) {
  if (!(max > 0)) return [0, 1];
  const raw = max / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((f) => f * power).find((s) => s >= raw);
  const top = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  return ticks;
}

// Rút gọn tiền cho trục: 1.250.000 -> "1,3tr", 450.000 -> "450k".
const pad = (n) => String(n).padStart(2, '0');

// Backend gom doanh thu theo giờ Việt Nam (Asia/Ho_Chi_Minh, UTC+7, không có giờ mùa hè),
// nên "hôm nay"/"tháng này" cũng phải tính theo giờ VN, không theo múi giờ trình duyệt.
const SHOP_UTC_OFFSET_MS = 7 * 60 * 60 * 1000;
function shopCalendar(now) {
  const local = new Date(now.getTime() + SHOP_UTC_OFFSET_MS);
  return { year: local.getUTCFullYear(), month: local.getUTCMonth(), day: local.getUTCDate() };
}

// 6 tháng gần nhất (tính cả tháng này), tháng không có doanh thu = 0 để trục không bỏ trống.
// Khóa `YYYY-MM` khớp monthlyRevenue của API.
export function lastSixMonths(monthlyRevenue = [], today = new Date()) {
  const byMonth = Object.fromEntries(monthlyRevenue.map((m) => [m._id, m]));
  const { year, month } = shopCalendar(today);
  return Array.from({ length: 6 }, (_, i) => {
    // Date.UTC tự chuyển tháng âm sang năm trước.
    const d = new Date(Date.UTC(year, month - (5 - i), 1));
    const key = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
    return { label: `T${d.getUTCMonth() + 1}/${String(d.getUTCFullYear()).slice(2)}`, value: byMonth[key]?.total || 0, count: byMonth[key]?.count || 0 };
  });
}

// Từng ngày từ mùng 1 đến hôm nay của tháng này, ngày không có doanh thu = 0. Khóa `YYYY-MM-DD` khớp dailyRevenue.
export function daysOfMonthSoFar(dailyRevenue = [], today = new Date()) {
  const byDay = Object.fromEntries(dailyRevenue.map((d) => [d._id, d]));
  const { year, month, day } = shopCalendar(today);
  const monthKey = `${year}-${pad(month + 1)}`;
  return Array.from({ length: day }, (_, i) => {
    const key = `${monthKey}-${pad(i + 1)}`;
    return { label: `${i + 1}/${month + 1}`, value: byDay[key]?.total || 0, count: byDay[key]?.count || 0 };
  });
}

export function compactCurrency(value) {
  if (value >= 1e9) return `${(value / 1e9).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}tỷ`;
  if (value >= 1e6) return `${(value / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}tr`;
  if (value >= 1e3) return `${Math.round(value / 1e3)}k`;
  return String(value);
}

// Màu biểu đồ lấy từ token (tailwind.config.js).
export const CHART = {
  line: '#56802E', // brand-500
  grid: '#E3EADB', // surface-border
  axis: '#5B6B5B', // ink-muted
  surface: '#FFFFFF',
  track: '#EEF5E6', // surface-muted
};

// Trạng thái đơn trên biểu đồ vòng — thứ tự vòng đã chạy validator dataviz (CVD, tương phản):
// xanh lá và cam không bao giờ kề nhau, kể cả chỗ nối đầu–cuối. Vàng < 3:1 nên chú thích luôn có nhãn + số.
export const ORDER_STATUS_SERIES = [
  { status: 'delivered', color: '#56802E' },
  { status: 'shipping', color: '#2F7FB8' },
  { status: 'pending', color: '#D99A00' },
  { status: 'cancelled', color: '#C2410C' },
  { status: 'confirmed', color: '#7B6CB8' },
].map((series) => ({ ...series, label: ORDER_STATUS_LABEL[series.status] }));

// Phương thức thanh toán (2 chuỗi, đã kiểm định).
export const PAYMENT_SERIES = [
  { method: 'cod', color: '#56802E' },
  { method: 'mock', color: '#2F7FB8' },
].map((series) => ({ ...series, label: PAYMENT_METHOD[series.method].short }));
