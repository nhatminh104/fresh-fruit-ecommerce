import React from 'react';
import {
  addCartItem,
  clearCart as clearRemoteCart,
  getCart,
  removeCartItem,
  updateCartItem,
} from '../services/cartService';
import { getAccessToken } from '../utils/authStorage';
import { useToast } from './ToastContext';
import { useAuth } from '../hooks/useAuth';
import { CUSTOMER_ONLY_MESSAGE } from '../constants/messages';
export const CartContext = React.createContext({
  items: [],
  loading: false,
  addItem: () => {},
  removeItem: () => {},
  updateQuantity: () => {},
  clear: () => {},
  clearLocal: () => {},
});
export function CartProvider({ children }) {
  const [items, setItems] = React.useState([]);
  const [loading, setLoading] = React.useState(false);
  const { user, isCustomer } = useAuth();
  const toast = useToast();
  const sync = React.useCallback((cart) => {
    const next = (cart?.items || [])
      .filter(({ product }) => product?._id)
      .map(({ product, quantity }) => ({ ...product, id: product._id, quantity }));
    setItems(next);
    return next;
  }, []);
  React.useEffect(() => {
    // Chỉ Khách hàng có giỏ; admin không gọi /carts (backend trả 403).
    if (!user?.id || !isCustomer || !getAccessToken()) {
      setItems([]);
      setLoading(false);
      return undefined;
    }
    let active = true;
    setLoading(true);
    getCart()
      .then(({ data }) => {
        if (active) sync(data.data);
      })
      .catch(() => {
        if (active) setItems([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [sync, user?.id, isCustomer]);
  const addItem = async (item) => {
    if (!getAccessToken()) return { requiresAuth: true };
    if (!isCustomer) {
      toast.info(CUSTOMER_ONLY_MESSAGE);
      return { notAllowed: true };
    }
    setLoading(true);
    try {
      const { data } = await addCartItem({ product: item.id || item._id, quantity: item.quantity || 1 });
      sync(data.data);
      toast.success('Đã thêm sản phẩm vào giỏ');
      return data.data;
    } catch (error) {
      toast.error(error.response?.data?.message || 'Không thể thêm sản phẩm vào giỏ');
      throw error;
    } finally {
      setLoading(false);
    }
  };
  const removeItem = async (id) => {
    setLoading(true);
    try {
      const { data } = await removeCartItem(id);
      sync(data.data);
    } finally {
      setLoading(false);
    }
  };
  const updateQuantity = async (id, quantity) => {
    if (quantity < 1) return removeItem(id);
    setLoading(true);
    try {
      const { data } = await updateCartItem({ product: id, quantity });
      sync(data.data);
    } finally {
      setLoading(false);
    }
  };
  const clear = async () => {
    setLoading(true);
    try {
      const { data } = await clearRemoteCart();
      sync(data.data);
    } finally {
      setLoading(false);
    }
  };
  // Backend đã xóa giỏ trong lúc tạo đơn: chỉ cần làm trống state, không gọi API.
  const clearLocal = () => setItems([]);
  return (
    <CartContext.Provider value={{ items, loading, addItem, removeItem, updateQuantity, clear, clearLocal }}>
      {children}
    </CartContext.Provider>
  );
}
