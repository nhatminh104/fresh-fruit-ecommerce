import { describe, expect, it } from 'vitest';
import { compactCurrency, daysOfMonthSoFar, lastSixMonths, monotoneSegments, niceTicks, smoothAreaPath, smoothLinePath } from './chart';

const pts = (ys) => ys.map((y, i) => ({ x: i * 10, y }));

describe('monotoneSegments', () => {
  it('không vượt quá giá trị hai đầu mỗi đoạn (không có đỉnh ảo)', () => {
    const data = pts([0, 120, 80, 400, 0, 0, 250]);
    for (const s of monotoneSegments(data)) {
      const lo = Math.min(s.from.y, s.to.y);
      const hi = Math.max(s.from.y, s.to.y);
      for (const c of [s.c1, s.c2]) {
        expect(c.y).toBeGreaterThanOrEqual(lo - 1e-9);
        expect(c.y).toBeLessThanOrEqual(hi + 1e-9);
      }
    }
  });

  it('đoạn bằng phẳng giữ nằm ngang (doanh thu 0 không bị cong xuống âm)', () => {
    const [flat] = monotoneSegments(pts([0, 0, 50])).slice(0, 1);
    expect(flat.c1.y).toBe(0);
    expect(flat.c2.y).toBe(0);
  });
});

describe('smoothLinePath / smoothAreaPath', () => {
  it('bắt đầu ở điểm đầu và dùng đường cong Bezier', () => {
    const d = smoothLinePath(pts([5, 10, 3]));
    expect(d.startsWith('M0,5')).toBe(true);
    expect((d.match(/C/g) || []).length).toBe(2);
  });
  it('vùng tô khép về đường đáy', () => {
    expect(smoothAreaPath(pts([5, 10]), 100)).toMatch(/L10,100 L0,100 Z$/);
  });
  it('một điểm hoặc rỗng không lỗi', () => {
    expect(smoothLinePath([])).toBe('');
    expect(smoothLinePath(pts([7]))).toBe('M0,7');
  });
});

describe('niceTicks', () => {
  it('chia trục thành số tròn phủ được giá trị lớn nhất', () => {
    expect(niceTicks(1_230_000)).toEqual([0, 500000, 1000000, 1500000]);
    expect(niceTicks(9)).toEqual([0, 2.5, 5, 7.5, 10]);
  });
  it('dữ liệu toàn 0 vẫn có trục', () => {
    expect(niceTicks(0)).toEqual([0, 1]);
  });
});

describe('compactCurrency', () => {
  it('rút gọn theo triệu / nghìn', () => {
    expect(compactCurrency(1_250_000)).toBe('1,3tr');
    expect(compactCurrency(450_000)).toBe('450k');
    expect(compactCurrency(0)).toBe('0');
  });
});

describe('lastSixMonths', () => {
  it('đủ 6 tháng kết thúc ở tháng này, qua năm đúng, tháng trống = 0', () => {
    const months = lastSixMonths([{ _id: '2026-01', total: 500, count: 2 }], new Date('2026-03-31T12:00:00+07:00'));
    expect(months.map((m) => m.label)).toEqual(['T10/25', 'T11/25', 'T12/25', 'T1/26', 'T2/26', 'T3/26']);
    expect(months[3]).toEqual({ label: 'T1/26', value: 500, count: 2 });
    expect(months[4].value).toBe(0);
  });
  it('bỏ qua tháng ngoài cửa sổ 6 tháng; không có dữ liệu thì toàn 0', () => {
    const months = lastSixMonths(
      [
        { _id: '2026-06', total: 999, count: 9 },
        { _id: '2026-12', total: 300, count: 1 },
      ],
      new Date('2026-12-03T12:00:00+07:00'),
    );
    expect(months.map((m) => m.label)).toEqual(['T7/26', 'T8/26', 'T9/26', 'T10/26', 'T11/26', 'T12/26']);
    expect(months.reduce((sum, m) => sum + m.value, 0)).toBe(300);
    expect(lastSixMonths(undefined, new Date('2026-12-03T12:00:00+07:00')).every((m) => m.value === 0)).toBe(true);
  });
  it('tính tháng theo giờ Việt Nam: trình duyệt UTC 20:00 ngày 31/12 đã là tháng 1 ở VN', () => {
    // 2026-12-31T20:00Z = 03:00 ngày 01/01/2027 giờ VN.
    const months = lastSixMonths([{ _id: '2027-01', total: 700, count: 1 }], new Date('2026-12-31T20:00:00Z'));
    expect(months.map((m) => m.label)).toEqual(['T8/26', 'T9/26', 'T10/26', 'T11/26', 'T12/26', 'T1/27']);
    expect(months[5].value).toBe(700);
  });
});

describe('daysOfMonthSoFar', () => {
  it('từ mùng 1 đến hôm nay, ngày trống = 0', () => {
    const days = daysOfMonthSoFar([{ _id: '2026-12-02', total: 90000, count: 1 }], new Date('2026-12-03T12:00:00+07:00'));
    expect(days).toEqual([
      { label: '1/12', value: 0, count: 0 },
      { label: '2/12', value: 90000, count: 1 },
      { label: '3/12', value: 0, count: 0 },
    ]);
  });
  it('hôm nay theo giờ Việt Nam: UTC 20:00 ngày 31/12 là ngày 1/1 ở VN', () => {
    const days = daysOfMonthSoFar([{ _id: '2027-01-01', total: 50000, count: 1 }], new Date('2026-12-31T20:00:00Z'));
    expect(days).toEqual([{ label: '1/1', value: 50000, count: 1 }]);
  });
});
