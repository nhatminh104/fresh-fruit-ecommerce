import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./api', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
const { default: api } = await import('./api');
const { getVouchers } = await import('./voucherService');

const guestCall = ['/vouchers', { skipAuth: true, skipAuthRefresh: true }];

describe('getVouchers', () => {
  beforeEach(() => api.get.mockReset());

  it('phiên hợp lệ: gọi một lần kèm phiên đăng nhập', async () => {
    api.get.mockResolvedValueOnce({ data: { data: [{ code: 'A' }] } });
    await expect(getVouchers()).resolves.toEqual({ data: { data: [{ code: 'A' }] } });
    expect(api.get.mock.calls).toEqual([['/vouchers']]);
  });

  it('401 (làm mới phiên không cứu được): gọi lại ở chế độ khách vãng lai', async () => {
    api.get.mockRejectedValueOnce({ response: { status: 401 } }).mockResolvedValueOnce({ data: { data: [] } });
    await getVouchers();
    expect(api.get.mock.calls[1]).toEqual(guestCall);
  });

  it('lỗi ở bước làm mới phiên: gọi lại ở chế độ khách vãng lai', async () => {
    api.get.mockRejectedValueOnce({ config: { url: '/auth/refresh' } }).mockResolvedValueOnce({ data: { data: [] } });
    await getVouchers();
    expect(api.get.mock.calls[1]).toEqual(guestCall);
  });

  it.each([
    ['mất mạng (không có response)', { message: 'Network Error', config: { url: '/vouchers' } }],
    ['lỗi máy chủ 500', { response: { status: 500 } }]
  ])('lỗi khác (%s): không gọi lại, báo lỗi cho trang', async (_, failure) => {
    api.get.mockRejectedValueOnce(failure);
    await expect(getVouchers()).rejects.toBe(failure);
    expect(api.get).toHaveBeenCalledTimes(1);
  });
});
