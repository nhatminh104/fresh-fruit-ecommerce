// Quy tắc chọn ảnh ở form admin, khớp với backend (POST /admin/uploads).
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_IMAGE_MB = 5;

// Trả câu báo lỗi, hoặc null nếu file dùng được.
export function imageFileError(file) {
  if (!file) return 'Chưa chọn ảnh';
  if (!IMAGE_TYPES.includes(file.type)) return `"${file.name}" không phải ảnh JPG, PNG hoặc WebP`;
  if (file.size > MAX_IMAGE_MB * 1024 * 1024) return `"${file.name}" lớn hơn ${MAX_IMAGE_MB}MB`;
  return null;
}

// Ảnh đầu danh sách là ảnh chính.
export const moveToFront = (list, index) => (index <= 0 || index >= list.length ? list : [list[index], ...list.filter((_, i) => i !== index)]);
export const removeAt = (list, index) => list.filter((_, i) => i !== index);
