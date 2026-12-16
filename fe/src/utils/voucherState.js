// Trạng thái hiển thị suy ra từ cờ bật/tắt, ngày và lượt dùng.
export function voucherState(item) {
  const now = Date.now();
  if (item.isActive === false) return { tone: 'neutral', label: 'Đã tắt' };
  if (item.endDate && new Date(item.endDate).getTime() < now) return { tone: 'danger', label: 'Hết hạn' };
  if (item.startDate && new Date(item.startDate).getTime() > now) return { tone: 'info', label: 'Chưa bắt đầu' };
  if (item.usageLimit && item.usedCount >= item.usageLimit) return { tone: 'warning', label: 'Hết lượt' };
  return { tone: 'brand', label: 'Đang áp dụng' };
}
