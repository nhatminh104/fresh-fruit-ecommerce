import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import VoucherCard from './VoucherCard';
import { ToastProvider } from '../../contexts/ToastContext';

const render = (voucher) => renderToStaticMarkup(<MemoryRouter><ToastProvider><VoucherCard voucher={voucher} /></ToastProvider></MemoryRouter>);
const offer = { _id: 'v1', discountType: 'fixed', discountValue: 20000, minOrderValue: 100000 };

describe('VoucherCard', () => {
  it('khách vãng lai (API không trả mã): hiện nút đăng nhập để lấy mã, không có nút sao chép', () => {
    const html = render(offer);
    expect(html).toContain('Đăng nhập để lấy mã');
    expect(html).toContain('href="/login"');
    expect(html).not.toContain('Sao chép mã');
  });

  it('đã đăng nhập (có mã): hiện mã và nút sao chép', () => {
    const html = render({ ...offer, code: 'GIAM20K' });
    expect(html).toContain('GIAM20K');
    expect(html).toContain('Sao chép mã GIAM20K');
    expect(html).not.toContain('Đăng nhập để lấy mã');
  });
});
