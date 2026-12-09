import { describe, expect, it } from 'vitest';
import { nextOrderActions, ORDER_STATUS_OPTIONS, paymentStatusLabel } from './orderStatus';
import { ORDER_STATUS_SERIES, PAYMENT_SERIES } from '../utils/chart';

describe('nextOrderActions', () => {
  it('theo đúng luồng chuyển trạng thái, có nhãn và kiểu nút', () => {
    expect(nextOrderActions({ status: 'pending' }).map((a) => [a.status, a.label, a.style])).toEqual([
      ['confirmed', 'Xác nhận', 'primary'],
      ['cancelled', 'Hủy đơn', 'danger'],
    ]);
    expect(nextOrderActions({ status: 'confirmed' }).map((a) => a.status)).toEqual(['shipping', 'cancelled']);
    expect(nextOrderActions({ status: 'shipping' }), 'đơn đang giao chờ khách phản hồi').toEqual([]);
    expect(nextOrderActions({ status: 'delivered' })).toEqual([]);
    expect(nextOrderActions({ status: 'khong-ton-tai' })).toEqual([]);
  });

  it('đơn Thanh toán mock chưa trả tiền chỉ còn nút hủy', () => {
    expect(nextOrderActions({ status: 'pending', paymentMethod: 'mock', paymentStatus: 'pending' }).map((a) => a.status)).toEqual(['cancelled']);
    expect(nextOrderActions({ status: 'confirmed', paymentMethod: 'mock', paymentStatus: 'paid' }).map((a) => a.status)).toEqual(['shipping', 'cancelled']);
    expect(nextOrderActions({ status: 'pending', paymentMethod: 'cod', paymentStatus: 'pending' }).map((a) => a.status)).toEqual(['confirmed', 'cancelled']);
  });
});

describe('paymentStatusLabel', () => {
  it('đơn hủy khi chưa trả tiền nói rõ là đã hủy', () => {
    expect(paymentStatusLabel({ status: 'cancelled', paymentStatus: 'pending' })).toBe('Đã hủy – chưa thanh toán');
    expect(paymentStatusLabel({ status: 'pending', paymentStatus: 'pending' })).toBe('Chưa thanh toán');
    expect(paymentStatusLabel({ status: 'cancelled', paymentStatus: 'refunded' })).toBe('Đã hoàn tiền');
  });
});

describe('biểu đồ dùng chung nhãn', () => {
  it('mọi trạng thái đơn và phương thức có nhãn', () => {
    expect(ORDER_STATUS_SERIES.map((s) => s.status).sort()).toEqual(ORDER_STATUS_OPTIONS.map((o) => o.value).sort());
    expect(ORDER_STATUS_SERIES.every((s) => s.label)).toBe(true);
    expect(PAYMENT_SERIES.map((s) => s.label)).toEqual(['COD', 'Online (demo)']);
  });
});
