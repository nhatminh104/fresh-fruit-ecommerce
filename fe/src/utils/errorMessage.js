// Thông báo lỗi hiển thị cho người dùng: ưu tiên message tiếng Việt từ API.
// Không có phản hồi từ server (mất mạng, server tắt) thì dùng câu tiếng Việt thay cho lỗi gốc của trình duyệt/axios.
export function getErrorMessage(error, fallback = 'Có lỗi xảy ra, vui lòng thử lại.') {
  const apiMessage = error?.response?.data?.message;
  if (apiMessage) return apiMessage;
  if (error?.request && !error?.response) return 'Không kết nối được máy chủ, vui lòng thử lại.';
  return error?.message || fallback;
}
