import { Link } from 'react-router-dom';
import EntityDetail, { InfoItem } from '../../components/admin/EntityDetail';
import { Badge, EmptyRow, Panel } from '../../components/admin/AdminUI';
import { table } from '../../components/admin/adminStyles';
import OrderStatusBadge from '../../components/order/OrderStatusBadge';
import { listAdmin } from '../../services/adminService';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDate, formatDateTime } from '../../utils/formatDate';
import { voucherState } from '../../utils/voucherState';

const loadOrders = async (voucher) => (await listAdmin('orders')).filter((order) => order.voucher === voucher._id);

export default function VoucherDetail() {
  return (
    <EntityDetail resource="vouchers" loadRelated={loadOrders} hideLabel="Tắt" showLabel="Bật lại">
      {(voucher, orders) => {
        const state = voucherState(voucher);
        return (
          <>
            <Panel>
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="rounded border border-dashed border-brand-300 bg-brand-50 px-3 py-1 font-mono text-lg font-bold text-brand-700">
                  {voucher.code}
                </h2>
                <Badge tone={state.tone} dot>
                  {state.label}
                </Badge>
                <Badge>{voucher.isPublic === false ? 'Mã riêng' : 'Công khai'}</Badge>
              </div>
              {voucher.description && <p className="mt-3 break-words text-sm text-ink-muted">{voucher.description}</p>}
              <dl className="mt-5 grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
                <InfoItem label="Mức giảm">
                  {voucher.discountType === 'percent' ? `${voucher.discountValue}%` : formatCurrency(voucher.discountValue)}
                </InfoItem>
                {voucher.discountType === 'percent' && (
                  <InfoItem label="Giảm tối đa">{voucher.maxDiscount ? formatCurrency(voucher.maxDiscount) : 'Không giới hạn'}</InfoItem>
                )}
                <InfoItem label="Đơn tối thiểu">{voucher.minOrderValue ? formatCurrency(voucher.minOrderValue) : 'Không yêu cầu'}</InfoItem>
                <InfoItem label="Đã dùng">
                  {voucher.usedCount || 0}
                  {voucher.usageLimit ? ` / ${voucher.usageLimit}` : ' (không giới hạn)'}
                </InfoItem>
                <InfoItem label="Mỗi khách">{voucher.perUserLimit ? `${voucher.perUserLimit} lần` : 'Không giới hạn'}</InfoItem>
                <InfoItem label="Bắt đầu">{formatDateTime(voucher.startDate)}</InfoItem>
                <InfoItem label="Kết thúc">{formatDateTime(voucher.endDate)}</InfoItem>
                <InfoItem label="Ngày tạo">{formatDateTime(voucher.createdAt)}</InfoItem>
              </dl>
            </Panel>

            <Panel
              title={`Đơn hàng đã dùng (${orders.length})`}
              subtitle="Gồm cả đơn đã hủy (đơn hủy được hoàn lại lượt dùng)"
              bodyClassName=""
            >
              <div className={table.wrap}>
                <table className={`${table.table} min-w-[560px]`}>
                  <thead>
                    <tr className={table.headRow}>
                      <th className={table.th}>Mã đơn / Ngày</th>
                      <th className={table.th}>Khách hàng</th>
                      <th className={`${table.th} text-right`}>Được giảm</th>
                      <th className={table.th}>Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className={table.body}>
                    {orders.length === 0 ? (
                      <EmptyRow colSpan={4}>Chưa có đơn hàng nào dùng voucher này.</EmptyRow>
                    ) : (
                      orders.map((order) => (
                        <tr className={table.row} key={order._id}>
                          <td className={table.td}>
                            <Link className="font-semibold text-brand-600 hover:underline" to={`/admin/orders/${order._id}`}>
                              {order.orderCode}
                            </Link>
                            <p className="text-xs text-ink-muted">{formatDate(order.createdAt)}</p>
                          </td>
                          <td className={table.td}>{order.user?.fullName || order.user?.email || '-'}</td>
                          <td className={`${table.td} text-right font-semibold`}>{formatCurrency(order.discountAmount)}</td>
                          <td className={table.td}>
                            <OrderStatusBadge order={order} />
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Panel>
          </>
        );
      }}
    </EntityDetail>
  );
}
