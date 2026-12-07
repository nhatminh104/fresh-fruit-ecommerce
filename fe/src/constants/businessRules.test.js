import { describe, expect, it } from 'vitest';
import * as backend from '../../../be/src/config/businessRules.js';
import * as frontend from './businessRules';

const SAMPLE_STOCKS = [undefined, null, 0, 3, 49, 50, 51, 500, '7'];

describe('luật nghiệp vụ', () => {
  it('khớp với backend (hằng số bằng giá trị, hàm bằng kết quả)', () => {
    expect(Object.keys(frontend).sort()).toEqual(Object.keys(backend).sort());
    for (const key of Object.keys(backend)) {
      if (typeof backend[key] === 'function') {
        for (const stock of SAMPLE_STOCKS) expect(frontend[key](stock), `${key}(${stock})`).toBe(backend[key](stock));
      } else {
        expect(frontend[key], key).toEqual(backend[key]);
      }
    }
  });

  it('maxQuantityFor lấy min(tồn kho, trần mỗi đơn)', () => {
    expect(frontend.maxQuantityFor(3)).toBe(3);
    expect(frontend.maxQuantityFor(500)).toBe(frontend.MAX_QUANTITY_PER_ITEM);
    expect(frontend.maxQuantityFor(undefined)).toBe(frontend.MAX_QUANTITY_PER_ITEM);
  });

  it('chỉ đơn chờ xác nhận và đã xác nhận còn hủy được', () => {
    expect(frontend.CANCELLABLE_STATUSES).toEqual(['pending', 'confirmed']);
  });
});
