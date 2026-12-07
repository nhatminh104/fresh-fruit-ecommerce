import { describe, expect, it } from 'vitest';
import { VoucherPromoTall, VoucherPromoWide } from './VoucherPromo';
import { renderStatic } from '../../test/renderStatic';

const offer = { _id: 'v1', discountType: 'fixed', discountValue: 20000, minOrderValue: 100000 };

describe.each([['VoucherPromoTall', VoucherPromoTall], ['VoucherPromoWide', VoucherPromoWide]])('%s', (_, Promo) => {
  it('chưa đăng nhập (API không trả mã): hiện nút đăng nhập để lấy mã', () => {
    const html = renderStatic(<Promo voucher={offer} />);
    expect(html).toContain('Đăng nhập để lấy mã');
    expect(html).toContain('href="/login"');
    expect(html).not.toContain('Sao chép mã');
  });

  it('đã đăng nhập: hiện mã và nút sao chép', () => {
    const html = renderStatic(<Promo voucher={{ ...offer, code: 'GIAM20K' }} />);
    expect(html).toContain('Sao chép mã GIAM20K');
    expect(html).not.toContain('Đăng nhập để lấy mã');
  });
});
