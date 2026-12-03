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
import { addItemBlocker, addItemPayload, canUseCart, cartErrorMessage, cartItemsFromServer, isRemoval } from '../utils/cart';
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
    const next = cartItemsFromServer(cart);
    setItems(next);
    return next;
  }, []);
  React.useEffect(() => {
    // Chỉ Khách hàng có giỏ; admin không gọi /carts (backend trả 403).
    if (!canUseCart({ userId: user?.id, isCustomer, hasToken: Boolean(getAccessToken()) })) {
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
    const blocker = addItemBlocker({ hasToken: Boolean(getAccessToken()), isCustomer });
    if (blocker === 'requiresAuth') return { requiresAuth: true };
    if (blocker === 'notAllowed') {
      toast.info(CUSTOMER_ONLY_MESSAGE);
      return { notAllowed: true };
    }
    setLoading(true);
    try {
      const { data } = await addCartItem(addItemPayload(item));
      sync(data.data);
      toast.success('Đã thêm sản phẩm vào giỏ');
      return data.data;
    } catch (error) {
      toast.error(cartErrorMessage(error, 'Không thể thêm sản phẩm vào giỏ'));
      throw error;
    } finally {
      setLoading(false);
    }
  };
  // Mọi thao tác giỏ báo lỗi bằng toast (vượt tồn kho, sản phẩm ngừng bán...) thay vì lỗi im lặng.
  const runCartAction = async (request, fallbackMessage) => {
    setLoading(true);
    try {
      const { data } = await request();
      return sync(data.data);
    } catch (error) {
      toast.error(cartErrorMessage(error, fallbackMessage));
      return null;
    } finally {
      setLoading(false);
    }
  };
  const removeItem = (id) => runCartAction(() => removeCartItem(id), 'Không thể xóa sản phẩm khỏi giỏ');
  const updateQuantity = (id, quantity) => {
    if (isRemoval(quantity)) return removeItem(id);
    return runCartAction(() => updateCartItem({ product: id, quantity }), 'Không thể cập nhật số lượng');
  };
  const clear = () => runCartAction(() => clearRemoteCart(), 'Không thể xóa giỏ hàng');
  // Backend đã xóa giỏ trong lúc tạo đơn: chỉ cần làm trống state, không gọi API.
  const clearLocal = () => setItems([]);
  return (
    <CartContext.Provider value={{ items, loading, addItem, removeItem, updateQuantity, clear, clearLocal }}>
      {children}
    </CartContext.Provider>
  );
}
