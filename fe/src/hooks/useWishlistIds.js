import { useCallback, useEffect, useState } from 'react';
import { useAuth } from './useAuth';
import { getWishlist } from '../services/wishlistService';

// Id các sản phẩm trong wishlist của Khách hàng, để trái tim yêu thích hiện đúng trạng thái.
// Admin và khách vãng lai không có wishlist; lỗi tải wishlist không làm hỏng trang đang xem.
export function useWishlistIds() {
  const { isCustomer } = useAuth();
  const [ids, setIds] = useState(() => new Set());

  useEffect(() => {
    if (!isCustomer) {
      setIds(new Set());
      return undefined;
    }
    let active = true;
    getWishlist()
      .then(({ data }) => {
        if (active) setIds(new Set((data.data?.products || []).map((p) => String(p._id || p))));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isCustomer]);

  const has = useCallback((id) => ids.has(String(id)), [ids]);
  const setWished = useCallback((id, wished) => {
    setIds((current) => {
      const next = new Set(current);
      if (wished) next.add(String(id));
      else next.delete(String(id));
      return next;
    });
  }, []);

  return { has, setWished };
}
