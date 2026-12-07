import { describe, expect, it } from 'vitest';
import ProductForm from './ProductForm';
import { OrderActions } from './OrderDetail';
import { renderStatic } from '../../test/renderStatic';

const noop = () => {};

describe('ProductForm', () => {
  it('ô giá bán và giá gốc chỉ nhận số nguyên VND (step 1)', () => {
    const html = renderStatic(<ProductForm />);
    for (const name of ['price', 'originalPrice']) {
      const input = html.match(new RegExp(`<input[^>]*id="field-${name}"[^>]*>`))?.[0];
      expect(input, name).toBeTruthy();
      expect(input).toMatch(/type="number"/);
      expect(input).toMatch(/step="1"/);
    }
  });
});

describe('OrderActions (chi tiết đơn admin)', () => {
  const buttons = (order) => [...renderStatic(<OrderActions order={order} busy={false} onPick={noop} />).matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map((m) => m[1]);

  it('đơn Thanh toán mock chưa trả tiền: chỉ có nút Hủy đơn', () => {
    expect(buttons({ status: 'pending', paymentMethod: 'mock', paymentStatus: 'pending' })).toEqual(['Hủy đơn']);
  });

  it('đơn COD chờ xác nhận: Xác nhận và Hủy đơn', () => {
    expect(buttons({ status: 'pending', paymentMethod: 'cod', paymentStatus: 'pending' })).toEqual(['Xác nhận', 'Hủy đơn']);
  });

  it('đơn đã giao: không còn nút nào', () => {
    expect(buttons({ status: 'delivered', paymentMethod: 'cod', paymentStatus: 'paid' })).toEqual([]);
  });
});
