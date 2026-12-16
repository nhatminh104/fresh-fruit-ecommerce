import { describe, expect, it } from 'vitest';
import * as backend from '../../../be/src/config/businessRules.js';
import * as frontend from './businessRules';

// Đầu vào mẫu để so kết quả từng hàm dùng chung; thêm hàm mới vào businessRules thì phải thêm mẫu ở đây.
const FUNCTION_SAMPLES = {
  maxQuantityFor: [[undefined], [null], [0], [3], [49], [50], [51], [500], ['7']],
  shippingFeeFor: [[0], [1], [499999], [500000], [500001], [1200000]],
  awaitingPrepayment: [
    [undefined],
    [{ paymentMethod: 'mock', paymentStatus: 'pending' }],
    [{ paymentMethod: 'mock', paymentStatus: 'paid' }],
    [{ paymentMethod: 'mock', paymentStatus: 'failed' }],
    [{ paymentMethod: 'cod', paymentStatus: 'pending' }],
  ],
  limitedByStock: [[undefined], [null], [0], [3], [49], [50], [51], ['7']],
  isReviewableOrder: [
    [undefined],
    [{ status: 'delivered' }],
    [{ status: 'shipping' }],
    [{ status: 'cancelled' }],
    [{ status: 'cancelled', returnedAt: '2026-12-01T00:00:00Z' }],
    [{ status: 'pending', returnedAt: '2026-12-01T00:00:00Z' }],
  ],
};

describe('luật nghiệp vụ', () => {
  it('frontend và backend có cùng danh sách luật', () => {
    expect(Object.keys(frontend).sort()).toEqual(Object.keys(backend).sort());
  });

  it('hằng số khớp giá trị với backend', () => {
    for (const [key, value] of Object.entries(backend)) {
      if (typeof value !== 'function') expect(frontend[key], key).toEqual(value);
    }
  });

  it('hàm cho cùng kết quả với backend trên mọi đầu vào mẫu', () => {
    for (const [key, value] of Object.entries(backend)) {
      if (typeof value !== 'function') continue;
      expect(FUNCTION_SAMPLES[key], `thiếu đầu vào mẫu cho ${key}`).toBeDefined();
      for (const args of FUNCTION_SAMPLES[key]) expect(frontend[key](...args), `${key}(${args})`).toBe(value(...args));
    }
  });

  it('maxQuantityFor lấy min(tồn kho, trần 50 mỗi sản phẩm)', () => {
    expect(frontend.maxQuantityFor(3)).toBe(3);
    expect(frontend.maxQuantityFor(500)).toBe(frontend.MAX_QUANTITY_PER_ITEM);
    expect(frontend.maxQuantityFor(undefined)).toBe(frontend.MAX_QUANTITY_PER_ITEM);
  });

  it('chỉ đơn chờ xác nhận và đã xác nhận còn hủy được', () => {
    expect(frontend.CANCELLABLE_STATUSES).toEqual(['pending', 'confirmed']);
    expect(frontend.EDITABLE_SHIPPING_ADDRESS_STATUSES).toEqual(['pending', 'confirmed']);
    expect(frontend.ADMIN_ORDER_TARGETS, 'admin không đặt được delivered').toEqual(['confirmed', 'cancelled', 'shipping']);
  });
});
