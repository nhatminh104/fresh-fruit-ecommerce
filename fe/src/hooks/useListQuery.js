import { useEffect, useMemo, useState } from 'react';
import { filterItems, paginate } from '../utils/listQuery';

// Ô tìm kiếm (debounce 300ms) + bộ lọc + phân trang cho danh sách đã tải đủ về trình duyệt.
// filters do trang giữ (state hoặc URL); đổi tìm kiếm/bộ lọc thì quay về trang 1.
export function useListQuery(items, { searchFields = [], filters = {}, derived = {}, pageSize = 10 } = {}) {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim().toLowerCase()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const filterKey = JSON.stringify(filters);
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, filterKey]);

  const fieldsKey = searchFields.join('|');
  const filtered = useMemo(
    () => filterItems(items, { search: debouncedSearch, searchFields, filters, derived }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- so sánh theo nội dung, không theo tham chiếu mảng/object
    [items, debouncedSearch, fieldsKey, filterKey]
  );

  return {
    search,
    setSearch,
    setPage,
    filtered,
    hasQuery: Boolean(debouncedSearch) || Object.values(filters).some(Boolean),
    ...paginate(filtered, page, pageSize),
  };
}
