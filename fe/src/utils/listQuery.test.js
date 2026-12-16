import { describe, expect, it } from 'vitest';
import { filterItems, getNested, paginate } from './listQuery';
import { saleStatus } from './saleStatus';

const orders = [
  { code: 'FF-1', status: 'pending', user: { fullName: 'Nguyễn An', email: 'an@x.vn' }, isApproved: true, rating: 5 },
  { code: 'FF-2', status: 'delivered', user: { fullName: 'Trần Bình' }, isApproved: false, rating: 4 },
  { code: 'FF-3', status: 'pending', user: null, isApproved: false, rating: 5 },
];

describe('getNested', () => {
  it('đọc đường dẫn lồng nhau, null an toàn', () => {
    expect(getNested(orders[0], 'user.email')).toBe('an@x.vn');
    expect(getNested(orders[2], 'user.email')).toBeNull();
  });
});

describe('filterItems', () => {
  it('lọc theo giá trị tính ra: sản phẩm thuộc danh mục ẩn không nằm trong "Đang bán"', () => {
    const products = [
      { name: 'Táo', isActive: true, category: { isActive: true } },
      { name: 'Cam', isActive: true, category: { isActive: false } },
      { name: 'Lê', isActive: false, category: { isActive: false } },
    ];
    const names = (value) => filterItems(products, { filters: { saleStatus: value }, derived: { saleStatus } }).map((p) => p.name);
    expect([names('selling'), names('categoryHidden'), names('hidden')]).toEqual([['Táo'], ['Cam'], ['Lê']]);
  });

  it('tìm theo nhiều trường lồng nhau (không phân biệt hoa thường đã chuẩn hóa)', () => {
    expect(filterItems(orders, { search: 'bình', searchFields: ['code', 'user.fullName'] }).map((o) => o.code)).toEqual(['FF-2']);
    expect(filterItems(orders, { search: 'ff-', searchFields: ['code'] })).toHaveLength(3);
  });
  it('bộ lọc so sánh dạng chuỗi, giá trị rỗng bị bỏ qua, kết hợp với tìm kiếm', () => {
    expect(filterItems(orders, { filters: { status: 'pending', rating: '' } }).map((o) => o.code)).toEqual(['FF-1', 'FF-3']);
    expect(filterItems(orders, { filters: { isApproved: 'false', rating: '5' } }).map((o) => o.code)).toEqual(['FF-3']);
    expect(filterItems(orders, { search: 'an', searchFields: ['user.fullName'], filters: { status: 'delivered' } })).toEqual([]);
  });
});

describe('paginate', () => {
  const items = Array.from({ length: 23 }, (_, i) => i + 1);
  it('cắt trang và trả from/to để hiển thị', () => {
    expect(paginate(items, 3, 10)).toEqual({ pageItems: [21, 22, 23], page: 3, totalPages: 3, from: 21, to: 23 });
  });
  it('trang vượt quá hoặc nhỏ hơn 1 được kéo về trang hợp lệ; danh sách rỗng vẫn có 1 trang', () => {
    expect(paginate(items, 9, 10).page).toBe(3);
    expect(paginate(items, 0, 10).page).toBe(1);
    expect(paginate([], 1, 10)).toEqual({ pageItems: [], page: 1, totalPages: 1, from: 0, to: 0 });
  });
});
