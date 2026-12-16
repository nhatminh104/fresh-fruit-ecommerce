import { describe, expect, it } from 'vitest';
import { discountPercent, voucherAmount, voucherCap } from './discount';

describe('discountPercent', () => {
  it('làm tròn phần trăm so với Giá gốc', () => {
    expect(discountPercent({ price: 120000, originalPrice: 145000 })).toBe(17);
  });
  it('không giảm khi thiếu hoặc không cao hơn Giá gốc', () => {
    expect(discountPercent({ price: 50000 })).toBeNull();
    expect(discountPercent({ price: 50000, originalPrice: 50000 })).toBeNull();
    expect(discountPercent({ price: 50000, originalPrice: 40000 })).toBeNull();
  });
});

describe('voucherCap', () => {
  it('chỉ voucher phần trăm có mức trần', () => {
    expect(voucherCap({ discountType: 'percent', discountValue: 10, maxDiscount: 50000 })).toMatch(/^tối đa 50\.000/);
    expect(voucherCap({ discountType: 'percent', discountValue: 10 })).toBeNull();
    expect(voucherCap({ discountType: 'fixed', discountValue: 50000, maxDiscount: 10000 })).toBeNull();
  });
});

describe('voucherAmount', () => {
  it('phân biệt voucher phần trăm và số tiền', () => {
    expect(voucherAmount({ discountType: 'percent', discountValue: 10 })).toBe('Giảm 10%');
    expect(voucherAmount({ discountType: 'fixed', discountValue: 50000 })).toMatch(/^Giảm 50\.000/);
  });
});
