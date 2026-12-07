// Rate limit trong bộ nhớ, cửa sổ cố định. Mỗi limiter có bộ đếm riêng,
// nên vượt giới hạn đăng nhập không chặn luôn đặt đơn hay thanh toán.
// Khi chạy sau reverse proxy, đặt TRUST_PROXY để req.ip là IP thật của người dùng.
// key: đếm theo gì (mặc định IP); route đã đăng nhập có thể đếm theo tài khoản.
const byIp = (req) => req.ip || req.socket?.remoteAddress || 'unknown';
export const byUser = (req) => (req.user?._id ? `user:${req.user._id}` : byIp(req));

export function rateLimit({ windowMs = 15 * 60 * 1000, max = 30, message = 'Quá nhiều yêu cầu, vui lòng thử lại sau', key: keyOf = byIp } = {}) {
  const buckets = new Map();

  const sweep = (now) => {
    if (buckets.size < 10000) return;
    for (const [key, bucket] of buckets) {
      if (now > bucket.resetAt) buckets.delete(key);
    }
  };

  return (req, res, next) => {
    const key = keyOf(req);
    const now = Date.now();
    sweep(now);
    let bucket = buckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }
    bucket.count += 1;
    if (bucket.count > max) {
      res.set('Retry-After', Math.ceil((bucket.resetAt - now) / 1000));
      return res.status(429).json({ success: false, message });
    }
    next();
  };
}
