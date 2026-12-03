import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Check, Package, ShoppingCart, TrendingUp, Users } from 'lucide-react';
import Loading from '../../components/common/Loading';
import ErrorMessage from '../../components/common/ErrorMessage';
import ProductImage from '../../components/common/ProductImage';
import OrderStatusBadge from '../../components/order/OrderStatusBadge';
import RatingStars from '../../components/product/RatingStars';
import { AreaChart, DonutChart, RingProgress, Sparkline } from '../../components/admin/Charts';
import { formatCurrency } from '../../utils/formatCurrency';
import { compactCurrency, daysOfMonthSoFar, lastSixMonths, ORDER_STATUS_SERIES, PAYMENT_SERIES } from '../../utils/chart';
import { getErrorMessage } from '../../utils/errorMessage';
import { updateAdmin } from '../../services/adminService';
import { useToast } from '../../contexts/ToastContext';
import api from '../../services/api';

function Card({ title, action, children, className = '' }) {
  return (
    <section className={`rounded-xl border border-surface-border bg-white p-5 shadow-subtle ${className}`}>
      {title && (
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-display text-base font-bold text-ink">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

const linkCls = 'inline-flex items-center gap-1 text-xs font-bold text-brand-600 hover:text-brand-700';

export default function Dashboard() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/admin/dashboard')
      .then(({ data: res }) => setData(res.data))
      .catch((err) => setError(getErrorMessage(err, 'Không thể tải tổng quan quản trị.')));
  }, []);

  const approve = async (review) => {
    try {
      await updateAdmin('reviews', review._id, { isApproved: true });
      setData((d) => ({ ...d, latestReviews: d.latestReviews.map((r) => (r._id === review._id ? { ...r, isApproved: true } : r)) }));
      toast.success('Đã duyệt đánh giá');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể duyệt đánh giá'));
    }
  };

  if (error) return <ErrorMessage message={error} />;
  if (!data) return <Loading />;

  const monthly = lastSixMonths(data.monthlyRevenue);
  const daily = daysOfMonthSoFar(data.dailyRevenue);
  const thisMonth = monthly[monthly.length - 1];
  const statusCount = Object.fromEntries((data.ordersByStatus || []).map((s) => [s.status, s.count]));
  const delivered = statusCount.delivered || 0;
  const inStock = Math.max(data.products - (data.lowStockCount || 0), 0);
  const totalSold = data.totalSold || 0;
  const paymentCount = Object.fromEntries((data.ordersByPayment || []).map((p) => [p.method, p.count]));

  const kpis = [
    { label: 'Doanh thu', value: formatCurrency(data.revenue), note: 'Đơn đã giao / đã thanh toán', icon: TrendingUp, tone: 'bg-brand-50 text-brand-600', to: '/admin/orders' },
    {
      label: 'Đơn hàng',
      value: data.orders,
      note: `${delivered} đơn đã giao`,
      ring: data.orders ? (delivered / data.orders) * 100 : 0,
      ringLabel: 'Tỉ lệ đơn đã giao',
      to: '/admin/orders',
    },
    { label: 'Khách hàng', value: data.customers, note: 'Tài khoản khách đã đăng ký', icon: Users, tone: 'bg-accent-light text-ink', to: '/admin/users' },
    {
      label: 'Sản phẩm đang bán',
      value: data.products,
      note: `${data.lowStockCount || 0} sắp hết hàng`,
      ring: data.products ? (inStock / data.products) * 100 : 0,
      ringLabel: 'Tỉ lệ sản phẩm đủ hàng',
      to: '/admin/products',
    },
  ];

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_20rem]">
      <div className="min-w-0 space-y-6">
        {/* KPI */}
        <div className="grid grid-cols-2 gap-4 2xl:grid-cols-4">
          {kpis.map((kpi) => (
            <Link key={kpi.label} to={kpi.to} className="flex items-center justify-between gap-3 rounded-xl border border-surface-border bg-white p-4 shadow-subtle transition hover:border-brand-300 hover:shadow-card sm:p-5">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-ink-muted sm:text-sm">{kpi.label}</p>
                <p className="mt-1 break-words font-display text-lg font-bold leading-tight text-ink sm:truncate sm:text-2xl">{kpi.value}</p>
                <p className="mt-0.5 text-[11px] text-ink-muted sm:truncate">{kpi.note}</p>
              </div>
              {kpi.ring != null ? (
                <span className="hidden sm:block">
                  <RingProgress percent={kpi.ring} label={`${kpi.ringLabel}: ${Math.round(kpi.ring)}%`} />
                </span>
              ) : (
                <span className={`hidden h-14 w-14 shrink-0 place-items-center rounded-full sm:grid ${kpi.tone}`}>
                  <kpi.icon size={24} aria-hidden="true" />
                </span>
              )}
            </Link>
          ))}
        </div>

        <div className="grid gap-6 2xl:grid-cols-[1fr_1.35fr]">
          <Card title="Sản phẩm bán chạy" action={<Link to="/admin/products" className={linkCls}>Tất cả <ArrowRight size={13} /></Link>}>
            {data.topProducts?.length ? (
              <ol className="divide-y divide-surface-border">
                {data.topProducts.map((p, i) => (
                  <li key={p._id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <span className="w-6 shrink-0 text-sm font-bold text-ink-light">#{i + 1}</span>
                    <ProductImage src={p.image} alt="" className="h-12 w-12 shrink-0 rounded-md bg-surface-subtle" imgClassName="p-1" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">{p.name}</p>
                      <p className="text-xs text-ink-muted">
                        {p.price != null ? `${formatCurrency(p.price)}${p.unit ? ` / ${p.unit}` : ''}` : 'Đã ngừng bán'}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-display text-lg font-bold text-ink">{p.quantity}</p>
                      <p className="text-[11px] text-ink-muted">đã bán · {totalSold ? Math.round((p.quantity / totalSold) * 100) : 0}%</p>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="py-8 text-center text-sm text-ink-muted">Chưa có đơn đủ điều kiện doanh thu.</p>
            )}
          </Card>

          <Card title="Doanh thu 6 tháng" action={<span className="hidden text-xs text-ink-muted sm:inline">Đơn đã giao hoặc đã thanh toán · tháng này tính đến hôm nay</span>}>
            <AreaChart data={monthly} formatValue={formatCurrency} formatAxis={compactCurrency} label="Doanh thu 6 tháng gần nhất" detail={(d) => `${d.count} đơn`} height={280} />
          </Card>
        </div>

        <Card title="Đánh giá mới nhất" action={<Link to="/admin/reviews" className={linkCls}>Quản lý đánh giá <ArrowRight size={13} /></Link>}>
          {data.latestReviews?.length ? (
            <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
              {data.latestReviews.map((r) => (
                <article key={r._id} className="flex flex-col rounded-lg border border-surface-border p-4">
                  <div className="flex items-center gap-2.5">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-50 text-sm font-bold text-brand-700">{(r.user?.fullName || 'K')[0].toUpperCase()}</span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-ink">{r.user?.fullName || 'Khách hàng'}</p>
                      <p className="text-[11px] text-ink-muted">{new Date(r.createdAt).toLocaleDateString('vi-VN')}</p>
                    </div>
                  </div>
                  <RatingStars rating={{ average: r.rating, count: 1 }} showCount={false} className="mt-3" />
                  <p className="mt-2 line-clamp-3 flex-1 text-sm text-ink-muted">{r.comment || 'Không có nhận xét.'}</p>
                  <div className="mt-3 flex items-center gap-2 border-t border-surface-border pt-3">
                    <ProductImage src={r.product?.images?.[0]} alt="" className="h-8 w-8 shrink-0 rounded bg-surface-subtle" />
                    <p className="min-w-0 flex-1 truncate text-xs text-ink">{r.product?.name}</p>
                    {r.isApproved ? (
                      <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-bold text-brand-700">Đã duyệt</span>
                    ) : (
                      <button type="button" onClick={() => approve(r)} className="inline-flex items-center gap-1 rounded-md bg-brand-500 px-2 py-1 text-[11px] font-bold text-white hover:bg-brand-600">
                        <Check size={12} /> Duyệt
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="py-6 text-center text-sm text-ink-muted">Chưa có đánh giá.</p>
          )}
        </Card>

        <Card title="Đơn hàng gần đây" action={<Link to="/admin/orders" className={linkCls}>Tất cả đơn <ArrowRight size={13} /></Link>}>
          <div className="-mx-5 overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-y border-surface-border bg-surface-subtle text-left text-xs font-semibold text-ink-muted">
                  <th className="px-5 py-2.5">Mã đơn</th>
                  <th className="px-3 py-2.5">Khách hàng</th>
                  <th className="px-3 py-2.5">Ngày đặt</th>
                  <th className="px-3 py-2.5 text-right">Tổng tiền</th>
                  <th className="px-5 py-2.5">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {(data.recentOrders || []).map((o) => (
                  <tr key={o._id} className="hover:bg-surface-subtle">
                    <td className="whitespace-nowrap px-5 py-3">
                      <Link to={`/admin/orders/${o._id}`} className="font-semibold text-brand-600 hover:underline">
                        {o.orderCode}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-ink">{o.user?.fullName || o.user?.email || '—'}</td>
                    <td className="px-3 py-3 text-ink-muted">{new Date(o.createdAt).toLocaleDateString('vi-VN')}</td>
                    <td className="px-3 py-3 text-right font-semibold text-ink">{formatCurrency(o.totalAmount)}</td>
                    <td className="px-5 py-3">
                      <OrderStatusBadge status={o.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* Cột phải */}
      <aside className="grid gap-6 sm:grid-cols-2 xl:grid-cols-1 xl:content-start">
        <Card>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-ink-muted">Doanh thu tháng này</p>
              <p className="mt-1 font-display text-2xl font-bold text-ink">{formatCurrency(thisMonth.value)}</p>
            </div>
            <span className="grid h-10 w-10 place-items-center rounded-full bg-brand-50 text-brand-600">
              <TrendingUp size={18} aria-hidden="true" />
            </span>
          </div>
          <div className="mt-4">
            <Sparkline data={daily} formatValue={compactCurrency} label="Doanh thu từng ngày trong tháng này" />
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-surface-border pt-3 text-xs">
            <span className="text-ink-muted">{thisMonth.count} đơn trong tháng</span>
            <Link to="/admin/orders" className={linkCls}>
              Xem đơn hàng <ArrowRight size={13} />
            </Link>
          </div>
        </Card>

        <Card title="Đơn theo trạng thái">
          <DonutChart
            data={ORDER_STATUS_SERIES.map((s) => ({ label: s.label, value: statusCount[s.status] || 0, color: s.color }))}
            centerLabel="Tổng đơn"
            label="Số đơn theo trạng thái"
            size={140}
          />
        </Card>

        <Card title="Thanh toán" action={<span className="text-[11px] text-ink-muted">Đơn có doanh thu</span>}>
          <DonutChart
            data={PAYMENT_SERIES.map((s) => ({ label: s.label, value: paymentCount[s.method] || 0, color: s.color }))}
            centerLabel="Đơn"
            label="Số đơn theo phương thức thanh toán"
            size={120}
            thickness={10}
          />
        </Card>

        <Card title="Sắp hết hàng" action={<Link to="/admin/inventory" className={linkCls}>Tồn kho <ArrowRight size={13} /></Link>}>
          <div className="flex items-center gap-3">
            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${data.lowStockCount ? 'bg-sale-light text-sale' : 'bg-brand-50 text-brand-600'}`}>
              {data.lowStockCount ? <AlertTriangle size={18} aria-hidden="true" /> : <Package size={18} aria-hidden="true" />}
            </span>
            <span className="min-w-0">
              <span className="block font-display text-lg font-bold text-ink">{data.lowStockCount || 0} sản phẩm</span>
              <span className="block text-xs text-ink-muted">{data.lowStockCount ? 'cần nhập thêm' : 'Tất cả đều đủ hàng'}</span>
            </span>
          </div>
          {data.lowStockProducts?.length > 0 && (
            <ul className="mt-4 divide-y divide-surface-border border-t border-surface-border">
              {data.lowStockProducts.map((p) => (
                <li key={p._id} className="flex items-center gap-3 py-2.5 last:pb-0">
                  <ProductImage src={p.images?.[0]} alt="" className="h-9 w-9 shrink-0 rounded bg-surface-subtle" imgClassName="p-0.5" />
                  <p className="min-w-0 flex-1 truncate text-sm text-ink">{p.name}</p>
                  <p className="shrink-0 text-right text-xs text-ink-muted">
                    <span className={`font-bold ${p.stock === 0 ? 'text-sale' : 'text-ink'}`}>{p.stock}</span> / ngưỡng {p.lowStockAt}
                  </p>
                </li>
              ))}
            </ul>
          )}
          {data.lowStockCount > (data.lowStockProducts?.length || 0) && (
            <p className="mt-2 text-xs text-ink-muted">và {data.lowStockCount - data.lowStockProducts.length} sản phẩm khác</p>
          )}
        </Card>

        <Link to="/admin/orders" className="flex items-center gap-4 rounded-xl border border-surface-border bg-white p-5 shadow-subtle hover:border-brand-300 sm:col-span-2 xl:col-span-1">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-accent-light text-ink">
            <ShoppingCart size={22} aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-lg font-bold text-ink">{data.pendingOrders || 0} đơn</span>
            <span className="block text-xs text-ink-muted">đang chờ xác nhận</span>
          </span>
          <ArrowRight size={16} className="text-ink-light" aria-hidden="true" />
        </Link>
      </aside>
    </div>
  );
}
