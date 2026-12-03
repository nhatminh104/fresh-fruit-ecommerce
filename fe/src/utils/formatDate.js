// Định dạng ngày giờ tiếng Việt dùng chung (trang khách và admin).
const toDate = (value) => {
  const date = new Date(value);
  return value == null || Number.isNaN(date.getTime()) ? null : date;
};

// "3 thg 12, 2026"
export function formatDate(value) {
  const date = toDate(value);
  return date ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium' }).format(date) : '-';
}

// "21:54 3 thg 12, 2026"
export function formatDateTime(value) {
  const date = toDate(value);
  return date ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(date) : '-';
}
