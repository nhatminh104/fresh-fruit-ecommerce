import { describe, expect, it } from 'vitest';
import backendUnits from '../../../be/src/data/vnAdministrativeUnits.json';
import { formatAddress, loadAdministrativeUnits } from './address';

describe('địa chỉ', () => {
  it('danh mục hành chính của frontend khớp backend (backend dùng để kiểm tra tỉnh/phường)', async () => {
    const units = await loadAdministrativeUnits();
    expect(units).toEqual(backendUnits);
    expect(units).toHaveLength(34);
  });

  it('formatAddress bỏ qua Quận/Huyện khi không có, vẫn hiện ở địa chỉ cũ', () => {
    expect(formatAddress({ streetAddress: '1 Lê Lợi', ward: 'Phường Sài Gòn', province: 'Thành phố Hồ Chí Minh' })).toBe(
      '1 Lê Lợi, Phường Sài Gòn, Thành phố Hồ Chí Minh'
    );
    expect(formatAddress({ streetAddress: '1 Lê Lợi', ward: 'Bến Nghé', district: 'Quận 1', province: 'Hồ Chí Minh' })).toBe(
      '1 Lê Lợi, Bến Nghé, Quận 1, Hồ Chí Minh'
    );
  });
});
