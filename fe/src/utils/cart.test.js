import { describe, expect, it } from 'vitest';
import {
  addItemBlocker,
  addItemPayload,
  canUseCart,
  cartErrorMessage,
  cartItemsFromServer,
  cartSubtotal,
  checkoutBlocker,
  checkoutTotals,
  decreasedQuantity,
  exceedsStock,
  isRemoval,
  isUnsellable,
  orderSignature,
  lineSubtotal,
} from './cart';

describe('cartItemsFromServer', () => {
  it('maps populated cart lines and drops lines whose product was deleted', () => {
    const cart = {
      items: [
        { product: { _id: 'p1', name: 'Táo', price: 90000, stock: 3 }, quantity: 2 },
        { product: null, quantity: 1 },
      ],
    };
    expect(cartItemsFromServer(cart)).toEqual([
      { _id: 'p1', id: 'p1', name: 'Táo', price: 90000, stock: 3, quantity: 2 },
    ]);
  });

  it('treats a missing cart as empty', () => {
    expect(cartItemsFromServer(undefined)).toEqual([]);
    expect(cartItemsFromServer({})).toEqual([]);
  });
});

describe('isUnsellable', () => {
  it('chỉ đánh dấu dòng backend báo sellable=false', () => {
    expect(isUnsellable({ sellable: false })).toBe(true);
    expect(isUnsellable({ sellable: true })).toBe(false);
    expect(isUnsellable({})).toBe(false);
  });
});

describe('cartSubtotal', () => {
  it('sums price × quantity', () => {
    expect(cartSubtotal([{ price: 90000, quantity: 2 }, { price: 15000, quantity: 3 }])).toBe(225000);
  });

  it('ignores lines without a usable price or quantity', () => {
    expect(cartSubtotal([{ price: undefined, quantity: 2 }, { price: 10000 }])).toBe(0);
    expect(cartSubtotal()).toBe(0);
  });
});

describe('checkoutTotals', () => {
  it('adds the shipping fee below the free-shipping threshold', () => {
    expect(checkoutTotals(200000, null)).toEqual({ subtotal: 200000, shipping: 30000, discount: 0, total: 230000 });
  });

  it('ships free from the threshold upward', () => {
    expect(checkoutTotals(500000, null)).toEqual({ subtotal: 500000, shipping: 0, discount: 0, total: 500000 });
  });

  it('uses the backend voucher quote as-is once a voucher is applied', () => {
    const quote = { subtotal: 200000, shippingFee: 30000, discountAmount: 20000, totalAmount: 210000 };
    expect(checkoutTotals(999999, quote)).toEqual({ subtotal: 200000, shipping: 30000, discount: 20000, total: 210000 });
  });
});

describe('lineSubtotal', () => {
  it('multiplies price by quantity and treats missing numbers as 0', () => {
    expect(lineSubtotal({ price: 90000, quantity: 2 })).toBe(180000);
    expect(lineSubtotal({ price: '90000', quantity: '3' })).toBe(270000);
    expect(lineSubtotal({ price: 90000 })).toBe(0);
    expect(lineSubtotal(undefined)).toBe(0);
  });
});

describe('canUseCart', () => {
  it('only a signed-in Customer with a token loads the cart', () => {
    expect(canUseCart({ userId: 'u1', isCustomer: true, hasToken: true })).toBe(true);
    expect(canUseCart({ userId: 'u1', isCustomer: false, hasToken: true })).toBe(false);
    expect(canUseCart({ userId: 'u1', isCustomer: true, hasToken: false })).toBe(false);
    expect(canUseCart({ userId: undefined, isCustomer: true, hasToken: true })).toBe(false);
  });
});

describe('addItemBlocker', () => {
  it('asks guests to sign in before checking the role', () => {
    expect(addItemBlocker({ hasToken: false, isCustomer: false })).toBe('requiresAuth');
  });
  it('blocks admins, lets Customers through', () => {
    expect(addItemBlocker({ hasToken: true, isCustomer: false })).toBe('notAllowed');
    expect(addItemBlocker({ hasToken: true, isCustomer: true })).toBeNull();
  });
});

describe('addItemPayload', () => {
  it('uses id or _id and defaults the quantity to 1', () => {
    expect(addItemPayload({ id: 'p1', quantity: 3 })).toEqual({ product: 'p1', quantity: 3 });
    expect(addItemPayload({ _id: 'p2' })).toEqual({ product: 'p2', quantity: 1 });
  });
});

describe('isRemoval', () => {
  it('a quantity below 1 removes the line', () => {
    expect(isRemoval(0)).toBe(true);
    expect(isRemoval(-1)).toBe(true);
    expect(isRemoval(1)).toBe(false);
  });
});

describe('cartErrorMessage', () => {
  it('prefers the backend message, otherwise the fallback', () => {
    const backend = { response: { data: { message: 'Sản phẩm chỉ còn 2 kg' } } };
    expect(cartErrorMessage(backend, 'Không thể cập nhật số lượng')).toBe('Sản phẩm chỉ còn 2 kg');
    expect(cartErrorMessage(new Error('Network Error'), 'Không thể cập nhật số lượng')).toBe('Không thể cập nhật số lượng');
    expect(cartErrorMessage(undefined, 'x')).toBe('x');
  });
});

describe('giỏ vượt tồn kho', () => {
  const line = (quantity, stock, extra = {}) => ({ id: 'p1', quantity, stock, ...extra });

  it('exceedsStock: chỉ dòng còn bán có số lượng lớn hơn mức mua được', () => {
    expect(exceedsStock(line(10, 3))).toBe(true);
    expect(exceedsStock(line(3, 3))).toBe(false);
    expect(exceedsStock(line(51, 100))).toBe(true);
    expect(exceedsStock(line(10, 3, { sellable: false }))).toBe(false);
  });

  it('decreasedQuantity: giảm một, dòng vượt kho về thẳng mức còn mua được, hết hàng về 0', () => {
    expect(decreasedQuantity(line(5, 10))).toBe(4);
    expect(decreasedQuantity(line(10, 3))).toBe(3);
    expect(decreasedQuantity(line(4, 3))).toBe(3);
    expect(decreasedQuantity(line(2, 0))).toBe(0);
    expect(decreasedQuantity(line(1, 10))).toBe(0);
  });

  it('checkoutBlocker: ngừng bán được báo trước, rồi tới vượt kho; giỏ hợp lệ thì null', () => {
    expect(checkoutBlocker([line(1, 5)])).toBeNull();
    expect(checkoutBlocker([line(10, 3)])).toMatch(/vượt số lượng còn hàng/);
    expect(checkoutBlocker([line(10, 3), line(1, 5, { sellable: false })])).toMatch(/ngừng bán/);
  });
});

describe('orderSignature', () => {
  const address = { _id: 'a1', recipientName: 'An', phone: '0901234567', province: 'HCM', ward: 'Sài Gòn', streetAddress: '12 Lê Lợi' };
  const request = { address, paymentMethod: 'cod', voucherCode: undefined, note: '' };
  it('bấm lại cùng nội dung thì giữ nguyên', () => {
    expect(orderSignature({ ...request, address: { ...address } })).toBe(orderSignature(request));
  });
  it('sửa chính địa chỉ đang chọn, ghi chú, voucher hay phương thức là yêu cầu mới', () => {
    for (const change of [{ address: { ...address, streetAddress: '34 Lê Lợi' } }, { note: 'Gọi trước' }, { voucherCode: 'GIAM10' }, { paymentMethod: 'mock' }]) {
      expect(orderSignature({ ...request, ...change })).not.toBe(orderSignature(request));
    }
  });
});
