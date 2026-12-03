import { useEffect, useState } from 'react';
import { getCategories } from '../services/categoryService';

// Danh mục dùng ở header, sidebar, footer: tải một lần cho cả phiên, các nơi dùng chung kết quả.
let cache = null;
let pending = null;

const load = () => {
  if (cache) return Promise.resolve(cache);
  if (!pending) {
    pending = getCategories()
      .then(({ data }) => {
        cache = data.data || [];
        return cache;
      })
      .catch(() => {
        pending = null;
        return [];
      });
  }
  return pending;
};

export function useCategories() {
  const [categories, setCategories] = useState(cache || []);
  useEffect(() => {
    let active = true;
    load().then((items) => {
      if (active) setCategories(items);
    });
    return () => {
      active = false;
    };
  }, []);
  return categories;
}
