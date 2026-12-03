import { describe, expect, it } from 'vitest';
import { cartItemsFromServer, cartSubtotal, checkoutTotals } from './cart';
import { FREE_SHIPPING_THRESHOLD, SHIPPING_FEE, shippingFeeFor } from '../constants/shipping';
import * as backendPricing from '../../../be/src/modules/orders/pricing.js';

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

describe('shipping rules', () => {
  it('match the backend order pricing', () => {
    expect(SHIPPING_FEE).toBe(backendPricing.SHIPPING_FEE);
    expect(FREE_SHIPPING_THRESHOLD).toBe(backendPricing.FREE_SHIPPING_THRESHOLD);
    for (const subtotal of [0, 499999, 500000, 1200000]) {
      expect(shippingFeeFor(subtotal)).toBe(backendPricing.shippingFeeFor(subtotal));
    }
  });
});
