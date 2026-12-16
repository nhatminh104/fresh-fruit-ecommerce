// Lọc + phân trang danh sách phía trình duyệt cho các trang quản trị (hàm thuần, có test).

export const getNested = (item, path) => path.split('.').reduce((acc, key) => (acc == null ? acc : acc[key]), item);

// search: chuỗi đã chuẩn hóa (trim + chữ thường). filters: { 'đường.dẫn': giá trị } — rỗng thì bỏ qua, so sánh dạng chuỗi.
// derived: { tên: (item) => giá trị } cho bộ lọc theo giá trị tính ra, không có sẵn trên item.
export function filterItems(items, { search = '', searchFields = [], filters = {}, derived = {} } = {}) {
  let result = items;
  if (search && searchFields.length) {
    result = result.filter((item) =>
      searchFields.some((field) => String(getNested(item, field) ?? '').toLowerCase().includes(search))
    );
  }
  for (const [path, value] of Object.entries(filters)) {
    if (value) result = result.filter((item) => String((derived[path] ? derived[path](item) : getNested(item, path)) ?? '') === String(value));
  }
  return result;
}

// Trang ngoài phạm vi được kéo về trang hợp lệ gần nhất. from/to đánh số từ 1 để hiển thị "from–to / total".
export function paginate(items, page, pageSize) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const current = Math.min(Math.max(1, page), totalPages);
  const start = (current - 1) * pageSize;
  return {
    pageItems: items.slice(start, start + pageSize),
    page: current,
    totalPages,
    from: items.length ? start + 1 : 0,
    to: Math.min(start + pageSize, items.length),
  };
}
