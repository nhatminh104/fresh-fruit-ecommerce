import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Check, CreditCard, MapPin, Plus, ShoppingCart, StickyNote, Tag } from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';
import ProductImage from '../../components/common/ProductImage';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import Loading from '../../components/common/Loading';
import EmptyState from '../../components/common/EmptyState';
import { useCart } from '../../hooks/useCart';
import { createAddress, getAddresses, updateAddress } from '../../services/addressService';
import { createOrder } from '../../services/orderService';
import { createPayment } from '../../services/paymentService';
import { getVouchers, quoteVoucher } from '../../services/voucherService';
import { cartSubtotal, checkoutBlocker, checkoutTotals, orderSignature } from '../../utils/cart';
import { formatCurrency } from '../../utils/formatCurrency';
import { getErrorMessage } from '../../utils/errorMessage';
import { PAYMENT_METHODS } from '../../constants/orderStatus';
import { PREPAID_METHODS } from '../../constants/businessRules';
import AddressFormFields from '../../components/address/AddressFormFields';
import { formatAddress } from '../../utils/address';
import { voucherAmount, voucherCap } from '../../utils/discount';

const blankAddress = {
  recipientName: '',
  phone: '',
  province: '',
  ward: '',
  streetAddress: '',
};
const REQUIRED_ADDRESS_FIELDS = Object.keys(blankAddress);

const CRUMBS = [{ label: 'Giỏ hàng', to: '/cart' }, { label: 'Thanh toán' }];
const BOX = 'rounded-lg border border-surface-border bg-white p-4 sm:p-5';
const BOX_TITLE = 'flex items-center gap-2 font-display text-lg font-bold text-ink';
const OPTION =
  'flex cursor-pointer gap-3 rounded-md border border-surface-border p-3 transition-colors hover:border-brand-300 has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50';

const STEPS = [
  { label: 'Giỏ hàng', state: 'done' },
  { label: 'Thanh toán', state: 'current' },
  { label: 'Hoàn tất', state: 'todo' },
];

function CheckoutSteps() {
  return (
    <ol className="flex items-center justify-center gap-2 text-xs font-semibold sm:gap-4 sm:text-sm" aria-label="Các bước đặt hàng">
      {STEPS.map((step, index) => (
        <li key={step.label} className="flex items-center gap-2 sm:gap-4">
          <span
            className="flex items-center gap-2"
            aria-current={step.state === 'current' ? 'step' : undefined}
          >
            <span
              className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${
                step.state === 'todo' ? 'border border-surface-border bg-white text-ink-muted' : 'bg-brand-600 text-white'
              }`}
            >
              {step.state === 'done' ? <Check size={14} aria-hidden="true" /> : index + 1}
            </span>
            <span className={step.state === 'todo' ? 'text-ink-muted' : 'text-ink'}>{step.label}</span>
          </span>
          {index < STEPS.length - 1 && <span className="h-px w-6 bg-surface-border sm:w-12" aria-hidden="true" />}
        </li>
      ))}
    </ol>
  );
}

export default function CheckoutPage() {
  const navigate = useNavigate();
  const { items, loading: cartLoading, clearLocal: clearLocalCart } = useCart();
  // Mã chống đặt trùng gắn với đúng lựa chọn lúc bấm: bấm lại cùng lựa chọn (mạng lỗi, bấm đúp) dùng lại mã cũ;
  // đổi hoặc sửa địa chỉ, phương thức, voucher hay ghi chú là một yêu cầu mới nên lấy mã mới (backend từ chối cùng mã khác nội dung).
  const orderRequest = useRef({ signature: '', key: '' });
  const idempotencyKeyFor = (signature) => {
    if (orderRequest.current.signature !== signature) {
      orderRequest.current = { signature, key: `web-${Date.now()}-${Math.random().toString(36).slice(2)}` };
    }
    return orderRequest.current.key;
  };

  const [addresses, setAddresses] = useState([]);
  const [selected, setSelected] = useState('');
  const [form, setForm] = useState(blankAddress);
  // Form địa chỉ đang mở: thêm mới (editingAddress = null) hoặc sửa một địa chỉ trong sổ.
  const [addressFormOpen, setAddressFormOpen] = useState(false);
  const [editingAddress, setEditingAddress] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [note, setNote] = useState('');
  const [voucherCode, setVoucherCode] = useState('');
  // Kết quả kiểm tra voucher từ backend: { voucher, subtotal, discountAmount, shippingFee, totalAmount }.
  const [quote, setQuote] = useState(null);
  const [checkingVoucher, setCheckingVoucher] = useState(false);
  const appliedVoucher = quote?.voucher || null;
  const [voucherError, setVoucherError] = useState('');
  const voucherInput = useRef(null);
  const [vouchers, setVouchers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingAddress, setSavingAddress] = useState(false);
  const [addressError, setAddressError] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      getAddresses().then(({ data }) => {
        const next = data.data || [];
        setAddresses(next);
        setSelected(next.find((address) => address.isDefault)?._id || next[0]?._id || '');
      }),
      getVouchers()
        .then(({ data }) => setVouchers(data.data || []))
        .catch(() => {}),
    ])
      .catch((err) => setError(err.response?.data?.message || 'Không thể tải địa chỉ.'))
      .finally(() => setLoading(false));
  }, []);

  const subtotal = useMemo(() => cartSubtotal(items), [items]);
  const cartBlocker = checkoutBlocker(items);

  // Gợi ý: backend đã chỉ trả voucher khách còn dùng được (kể cả số lần mỗi khách); ở đây chỉ lọc theo đơn tối thiểu.
  const suggestedVouchers = vouchers.filter((voucher) => subtotal >= (voucher.minOrderValue || 0));

  const applyVoucher = async (code) => {
    const normalized = String(code || '').trim().toUpperCase();
    if (!normalized) return;
    setVoucherError('');
    setCheckingVoucher(true);
    try {
      const { data } = await quoteVoucher(normalized);
      setQuote(data.data);
      setVoucherCode(data.data.voucher.code);
    } catch (err) {
      setQuote(null);
      setVoucherError(getErrorMessage(err, 'Mã voucher không hợp lệ hoặc không còn khả dụng.'));
    } finally {
      setCheckingVoucher(false);
    }
  };

  const clearVoucher = () => {
    setQuote(null);
    setVoucherCode('');
    setVoucherError('');
  };

  const totals = useMemo(() => checkoutTotals(subtotal, quote), [subtotal, quote]);

  const openAddressForm = (address = null) => {
    setEditingAddress(address);
    setForm(address ? Object.fromEntries(REQUIRED_ADDRESS_FIELDS.map((field) => [field, address[field] || ''])) : blankAddress);
    setAddressError('');
    setAddressFormOpen(true);
  };
  const closeAddressForm = () => {
    setEditingAddress(null);
    setForm(blankAddress);
    setAddressError('');
    setAddressFormOpen(false);
  };

  // Địa chỉ được lưu vào sổ địa chỉ (thêm mới hoặc sửa) rồi được chọn; đặt hàng lại không tạo địa chỉ trùng.
  async function saveAddress() {
    setAddressError('');
    if (REQUIRED_ADDRESS_FIELDS.some((field) => !String(form[field] || '').trim())) {
      setAddressError('Vui lòng nhập đầy đủ thông tin địa chỉ.');
      return;
    }
    setSavingAddress(true);
    try {
      const { data } = editingAddress
        ? await updateAddress(editingAddress._id, form)
        : await createAddress({ ...form, isDefault: addresses.length === 0 });
      const saved = data.data;
      setAddresses((current) =>
        editingAddress ? current.map((address) => (address._id === saved._id ? saved : address)) : [...current, saved]
      );
      setSelected(saved._id);
      closeAddressForm();
    } catch (err) {
      setAddressError(getErrorMessage(err, 'Không thể lưu địa chỉ.'));
    } finally {
      setSavingAddress(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      if (!selected) throw new Error('Vui lòng chọn hoặc thêm địa chỉ giao hàng.');
      if (cartBlocker) throw new Error(cartBlocker);
      // Mã đã gõ mà chưa áp dụng: không đặt đơn với giá gốc khi khách tưởng đã được giảm.
      if (!appliedVoucher && voucherCode.trim()) {
        setVoucherError('Mã này chưa được áp dụng. Bấm "Áp dụng" hoặc "Xóa mã" rồi đặt hàng.');
        voucherInput.current?.focus();
        return;
      }
      const voucher = appliedVoucher?.code || undefined;
      // Đơn hàng = toàn bộ giỏ trên server; chỉ gửi địa chỉ đã chọn trong sổ địa chỉ.
      const response = await createOrder({
        addressId: selected,
        paymentMethod,
        note,
        voucherCode: voucher,
        idempotencyKey: idempotencyKeyFor(
          orderSignature({ address: addresses.find((address) => address._id === selected), paymentMethod, voucherCode: voucher, note })
        ),
      });
      const order = response.data.data;
      clearLocalCart();
      if (PREPAID_METHODS.includes(paymentMethod)) {
        try {
          await createPayment({ orderId: order._id, method: paymentMethod });
          navigate(`/payment-result?orderId=${order._id}`);
        } catch {
          // Đơn đã tạo thành công — chuyển đến chi tiết đơn để thanh toán lại
          navigate(`/orders/${order._id}?payment=failed`);
        }
      } else {
        navigate(`/payment-result?orderId=${order._id}`);
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Không thể tạo đơn hàng.'));
    } finally {
      setSaving(false);
    }
  }

  if (cartLoading || loading)
    return (
      <>
        <PageHeader title="Thanh toán" crumbs={CRUMBS} />
        <Loading />
      </>
    );
  if (!items.length)
    return (
      <>
        <PageHeader title="Thanh toán" crumbs={CRUMBS} />
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <EmptyState
            icon={ShoppingCart}
            title="Giỏ hàng đang trống"
            action={
              <Link className="btn-primary" to="/products">
                Xem sản phẩm
              </Link>
            }
          />
        </div>
      </>
    );

  return (
    <>
      <PageHeader title="Thanh toán" crumbs={CRUMBS} />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <CheckoutSteps />

        {error && (
          <div className="mt-6">
            <ErrorMessage message={error} />
          </div>
        )}

        <form className="mt-6 grid items-start gap-6 lg:grid-cols-[1fr_24rem]" onSubmit={submit}>
          <div className="space-y-6">
            {/* Địa chỉ giao hàng */}
            <section className={BOX}>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-border pb-3">
                <h2 className={BOX_TITLE}>
                  <MapPin size={18} className="text-brand-600" aria-hidden="true" />
                  Địa chỉ giao hàng
                </h2>
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700"
                  onClick={() => (addressFormOpen ? closeAddressForm() : openAddressForm())}
                >
                  {!addressFormOpen && <Plus size={14} aria-hidden="true" />}
                  {addressFormOpen ? 'Chọn địa chỉ có sẵn' : 'Thêm địa chỉ mới'}
                </button>
              </div>
              {addressFormOpen ? (
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <AddressFormFields
                    idPrefix="checkout-address"
                    value={form}
                    previous={editingAddress ? [editingAddress.ward, editingAddress.district, editingAddress.province].filter(Boolean).join(', ') : ''}
                    onChange={(patch) => setForm((current) => ({ ...current, ...patch }))}
                  />
                  {addressError && <p className="text-sm font-semibold text-red-600 sm:col-span-2">{addressError}</p>}
                  <div className="sm:col-span-2">
                    <Button type="button" onClick={saveAddress} disabled={savingAddress}>
                      {savingAddress ? 'Đang lưu...' : 'Lưu và dùng địa chỉ này'}
                    </Button>
                  </div>
                </div>
              ) : addresses.length ? (
                <div className="mt-4 grid gap-3">
                  {addresses.map((address) => (
                    <label key={address._id} className={OPTION}>
                      <input
                        type="radio"
                        name="address"
                        className="mt-1 accent-brand-500"
                        checked={selected === address._id}
                        onChange={() => setSelected(address._id)}
                      />
                      <span className="min-w-0 flex-1 text-sm">
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <strong className="text-ink">{address.recipientName}</strong>
                          <span className="text-ink-muted">· {address.phone}</span>
                          {address.isDefault && (
                            <span className="rounded-sm bg-brand-100 px-1.5 py-0.5 text-[11px] font-bold text-brand-700">
                              Mặc định
                            </span>
                          )}
                        </span>
                        <span className="mt-1 block text-ink-muted">
                          {formatAddress(address)}
                        </span>
                      </span>
                      <button
                        type="button"
                        className="shrink-0 self-start text-sm font-semibold text-brand-600 hover:text-brand-700"
                        aria-label={`Sửa địa chỉ của ${address.recipientName}`}
                        onClick={() => openAddressForm(address)}
                      >
                        Sửa
                      </button>
                    </label>
                  ))}
                </div>
              ) : (
                <p className="mt-4 text-sm text-ink-muted">Bạn chưa có địa chỉ. Hãy thêm địa chỉ mới.</p>
              )}
            </section>

            {/* Phương thức thanh toán */}
            <section className={BOX}>
              <h2 className={`${BOX_TITLE} border-b border-surface-border pb-3`}>
                <CreditCard size={18} className="text-brand-600" aria-hidden="true" />
                Phương thức thanh toán
              </h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {PAYMENT_METHODS.map(({ value, label }) => (
                  <label key={value} className={OPTION}>
                    <input
                      type="radio"
                      name="payment"
                      value={value}
                      className="mt-0.5 accent-brand-500"
                      checked={paymentMethod === value}
                      onChange={(event) => setPaymentMethod(event.target.value)}
                    />
                    <span className="text-sm font-semibold text-ink">{label}</span>
                  </label>
                ))}
              </div>
            </section>

            {/* Voucher */}
            <section className={BOX}>
              <h2 className={`${BOX_TITLE} border-b border-surface-border pb-3`}>
                <Tag size={18} className="text-brand-600" aria-hidden="true" />
                Mã voucher
              </h2>
              <div className="mt-4">
                {appliedVoucher ? (
                  <div className="flex items-center justify-between gap-3 rounded-md border border-brand-500 bg-brand-50 px-4 py-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-brand-700">{appliedVoucher.code}</p>
                      <p className="text-xs text-ink-muted">
                        {voucherAmount(appliedVoucher)}
                        {voucherCap(appliedVoucher) && ` (${voucherCap(appliedVoucher)})`}
                        {appliedVoucher.minOrderValue
                          ? ` · Đơn tối thiểu ${formatCurrency(appliedVoucher.minOrderValue)}`
                          : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={clearVoucher}
                      className="shrink-0 rounded-md border border-surface-border bg-white px-3 py-1.5 text-xs font-bold text-ink-muted hover:text-ink"
                    >
                      Hủy
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex gap-2">
                      <div className="relative min-w-0 flex-1">
                        <Tag
                          size={16}
                          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-light"
                          aria-hidden="true"
                        />
                        <input
                          ref={voucherInput}
                          type="text"
                          value={voucherCode}
                          onKeyDown={(event) => {
                            // Enter trong ô mã là áp dụng mã, không phải đặt hàng.
                            if (event.key !== 'Enter') return;
                            event.preventDefault();
                            if (!checkingVoucher) applyVoucher(voucherCode);
                          }}
                          aria-label="Mã voucher"
                          onChange={(event) => {
                            setVoucherCode(event.target.value.toUpperCase());
                            setVoucherError('');
                          }}
                          placeholder="Nhập mã voucher (nếu có)"
                          className="w-full rounded-md border border-surface-border py-2.5 pl-10 pr-4 text-sm text-ink outline-none placeholder:text-ink-light focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
                        />
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        className="shrink-0"
                        onClick={() => applyVoucher(voucherCode)}
                        disabled={!voucherCode.trim() || checkingVoucher}
                      >
                        {checkingVoucher ? 'Đang kiểm tra...' : 'Áp dụng'}
                      </Button>
                    </div>
                    {voucherCode.trim() && (
                      <button
                        type="button"
                        onClick={clearVoucher}
                        className="mt-2 text-xs font-semibold text-ink-muted hover:text-ink"
                      >
                        Xóa mã
                      </button>
                    )}
                    {voucherError && <p role="alert" className="mt-2 text-xs font-semibold text-red-600">{voucherError}</p>}
                  </>
                )}
                {!appliedVoucher && suggestedVouchers.length > 0 && (
                  <div className="mt-3">
                    <p className="text-xs font-semibold text-ink-muted">Voucher dùng được cho đơn này</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {suggestedVouchers.slice(0, 4).map((voucher) => (
                        <button
                          key={voucher._id}
                          type="button"
                          disabled={checkingVoucher}
                          onClick={() => applyVoucher(voucher.code)}
                          className="rounded-md border border-dashed border-brand-400 bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700 transition-colors hover:bg-brand-100 disabled:opacity-50"
                        >
                          {voucher.code} ·{' '}
                          {voucherAmount(voucher)}
                          {voucherCap(voucher) && ` (${voucherCap(voucher)})`}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* Ghi chú */}
            <section className={BOX}>
              <h2 className={`${BOX_TITLE} border-b border-surface-border pb-3`}>
                <StickyNote size={18} className="text-brand-600" aria-hidden="true" />
                <label htmlFor="checkout-note">Ghi chú đơn hàng</label>
              </h2>
              <textarea
                id="checkout-note"
                className="mt-4 w-full rounded-md border border-surface-border px-4 py-3 text-sm text-ink outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
                rows="3"
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            </section>
          </div>

          {/* Tóm tắt đơn hàng */}
          <aside className={`${BOX} lg:sticky lg:top-52`}>
            <h2 className={`${BOX_TITLE} border-b border-surface-border pb-3`}>Đơn hàng ({items.length} sản phẩm)</h2>
            <ul className="max-h-72 divide-y divide-surface-border overflow-y-auto pt-1">
              {items.map((item) => (
                <li key={item.id} className="flex items-center gap-3 py-3">
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-md border border-surface-border bg-surface-subtle">
                    <ProductImage src={item.images?.[0] || item.image} alt={item.name} className="h-full w-full" imgClassName="p-1" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-semibold text-ink">{item.name}</p>
                    <p className="text-xs text-ink-muted">
                      {item.quantity} × {formatCurrency(item.price)}
                      {item.unit ? ` / ${item.unit}` : ''}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-bold text-ink">
                    {formatCurrency((Number(item.price) || 0) * (Number(item.quantity) || 0))}
                  </span>
                </li>
              ))}
            </ul>

            <dl className="space-y-3 border-y border-surface-border py-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-ink-muted">Tạm tính</dt>
                <dd className="font-semibold text-ink">{formatCurrency(totals.subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-muted">Phí giao hàng</dt>
                <dd className={totals.shipping ? 'font-semibold text-ink' : 'font-semibold text-brand-700'}>
                  {totals.shipping ? formatCurrency(totals.shipping) : 'Miễn phí'}
                </dd>
              </div>
              {totals.discount > 0 && (
                <div className="flex justify-between">
                  <dt className="text-ink-muted">Giảm giá voucher</dt>
                  <dd className="font-semibold text-sale">-{formatCurrency(totals.discount)}</dd>
                </div>
              )}
            </dl>
            <div className="mt-4 flex items-baseline justify-between">
              <span className="font-semibold text-ink">Tổng cộng</span>
              <span className="font-display text-2xl font-bold text-brand-600">{formatCurrency(totals.total)}</span>
            </div>
            <p className="mt-1 text-[11px] text-ink-muted">Tổng tiền cuối cùng do hệ thống xác nhận khi tạo đơn.</p>
            <Button className="mt-5 w-full" size="lg" type="submit" disabled={saving || checkingVoucher || addressFormOpen || !selected || Boolean(cartBlocker)}>
              {saving ? 'Đang tạo đơn...' : 'Đặt hàng'}
            </Button>
            {cartBlocker && (
              <p className="mt-2 text-xs font-semibold text-red-600" role="alert">
                {cartBlocker} <Link to="/cart" className="underline">Sửa giỏ hàng</Link>
              </p>
            )}
            {(addressFormOpen || !selected) && (
              <p className="mt-2 text-xs text-ink-muted">Lưu hoặc chọn một địa chỉ giao hàng để đặt hàng.</p>
            )}
            <Link to="/cart" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700">
              <ArrowLeft size={14} aria-hidden="true" />
              Quay lại giỏ hàng
            </Link>
          </aside>
        </form>
      </div>
    </>
  );
}
