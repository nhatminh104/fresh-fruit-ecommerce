import { env } from '../config/env';

// Ảnh admin tải lên được lưu dạng đường dẫn tương đối "/uploads/..." và phục vụ bởi backend,
// nên cần ghép với origin của API. Link ngoài (https://...) giữ nguyên.
export function assetUrl(src, apiUrl = env.apiUrl) {
  if (typeof src !== 'string' || !src.startsWith('/uploads/')) return src;
  try {
    return `${new URL(apiUrl).origin}${src}`;
  } catch {
    return src;
  }
}
