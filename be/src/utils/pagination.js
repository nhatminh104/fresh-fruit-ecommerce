// page/limit từ query string: số nguyên dương hữu hạn, ngoài khoảng thì kẹp lại, không phải số thì dùng mặc định.
// ('1.5' -> 1, 'Infinity' -> mặc định, limit > maxLimit -> maxLimit.)
const positiveInt = (value, fallback) => {
  const n = Math.floor(Number(value));
  return Number.isFinite(n) && n >= 1 ? n : fallback;
};

export function parsePagination(query = {}, { defaultLimit = 12, maxLimit = 50 } = {}) {
  const page = positiveInt(query.page, 1);
  const limit = Math.min(positiveInt(query.limit, defaultLimit), maxLimit);
  return { page, limit, skip: (page - 1) * limit };
}
