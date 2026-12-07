import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Package, PackageX, PencilLine, RefreshCw, Search, X } from 'lucide-react';
import { AdminPage, Badge, EmptyRow, FilterTabs, PageIntro, Panel, StatTile } from '../../components/admin/AdminUI';
import { inputCls, labelCls, table } from '../../components/admin/adminStyles';
import Loading from '../../components/common/Loading';
import ErrorMessage from '../../components/common/ErrorMessage';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import ProductImage from '../../components/common/ProductImage';
import { listAdmin, updateAdmin } from '../../services/adminService';
import { getErrorMessage } from '../../utils/errorMessage';
import { useToast } from '../../contexts/ToastContext';
import { DEFAULT_LOW_STOCK_AT } from '../../constants/businessRules';

export default function Inventory() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState('');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ adjustment: '', lowStockAt: '' });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await listAdmin('inventory');
      setItems(Array.isArray(data) ? data : []);
    } catch (loadError) {
      setError(getErrorMessage(loadError, 'Không thể tải tồn kho.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openEdit = (item) => {
    setEditing(item);
    setForm({ adjustment: '', lowStockAt: String(item.lowStockAt ?? DEFAULT_LOW_STOCK_AT) });
  };

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await updateAdmin('inventory', editing.product?._id || editing.product, {
        adjustment: form.adjustment === '' ? 0 : Number(form.adjustment),
        lowStockAt: Number(form.lowStockAt),
      });
      toast.success('Đã cập nhật tồn kho.');
      setEditing(null);
      await load();
    } catch (saveError) {
      toast.error(getErrorMessage(saveError, 'Không thể cập nhật tồn kho.'));
    } finally {
      setSaving(false);
    }
  };

  // Cùng quy tắc với dashboard: chỉ sản phẩm đang bán mới bị coi là sắp hết hàng.
  const isLow = (item) => item.product?.isActive !== false && item.stock <= (item.lowStockAt ?? DEFAULT_LOW_STOCK_AT);
  const isOut = (item) => item.product?.isActive !== false && item.stock <= 0;
  const adjustment = Number(form.adjustment) || 0;
  const nextQuantity = editing ? editing.stock + adjustment : 0;

  const lowCount = items.filter((item) => isLow(item) && !isOut(item)).length;
  const outCount = items.filter(isOut).length;
  // "Đủ hàng" chỉ tính sản phẩm đang bán, khớp điều kiện sắp hết hàng của backend (sản phẩm ngừng bán không thuộc nhóm nào).
  const isOk = (item) => item.product?.isActive !== false && !isLow(item);
  const okCount = items.filter(isOk).length;

  const filtered = items.filter((item) => {
    const q = search.trim().toLowerCase();
    if (q && !(item.product?.name || '').toLowerCase().includes(q)) return false;
    const low = isLow(item);
    if (stockFilter === 'low' && !low) return false;
    if (stockFilter === 'ok' && !isOk(item)) return false;
    return true;
  });

  const tabs = [
    { value: '', label: 'Tất cả tồn kho', count: items.length },
    { value: 'low', label: 'Sắp hết hàng', count: lowCount + outCount },
    { value: 'ok', label: 'Đủ hàng', count: okCount },
  ];

  const statusOf = (item) => {
    if (item.product?.isActive === false) return { label: 'Ngừng bán', tone: 'neutral' };
    if (isOut(item)) return { label: 'Hết hàng', tone: 'danger' };
    if (isLow(item)) return { label: 'Sắp hết', tone: 'warning' };
    return { label: 'Đủ hàng', tone: 'brand' };
  };

  return (
    <AdminPage>
      <PageIntro
        actions={
          <Button type="button" variant="secondary" size="sm" icon={RefreshCw} onClick={load} disabled={loading}>
            {loading ? 'Đang tải...' : 'Làm mới'}
          </Button>
        }
      >
        Theo dõi số lượng tồn và điều chỉnh nhập / xuất kho
      </PageIntro>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile icon={Package} label="Tổng sản phẩm" value={items.length} />
        <StatTile icon={CheckCircle2} label="Đủ hàng" value={okCount} tone="info" />
        <StatTile icon={AlertTriangle} label="Sắp hết" value={lowCount} tone="warning" />
        <StatTile icon={PackageX} label="Hết hàng" value={outCount} tone="danger" />
      </div>

      {error && <ErrorMessage message={error} />}

      <Panel bodyClassName="">
        <div className="flex flex-col gap-3 border-b border-surface-border p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-xs">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-light" aria-hidden="true" />
            <input
              type="search"
              value={search}
              aria-label="Tìm sản phẩm"
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo tên sản phẩm..."
              className={`${inputCls} py-2 pl-9 pr-9`}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink-muted hover:bg-surface-muted hover:text-ink"
                aria-label="Xóa tìm kiếm"
              >
                <X size={14} />
              </button>
            )}
          </div>
          <FilterTabs tabs={tabs} value={stockFilter} onChange={setStockFilter} label="Lọc theo tồn kho" />
        </div>

        {loading ? (
          <Loading />
        ) : (
          <div className={table.wrap}>
            <table className={`${table.table} min-w-[640px]`}>
              <thead>
                <tr className={table.headRow}>
                  <th className={table.th}>Sản phẩm</th>
                  <th className={`${table.th} text-right`}>Tồn kho</th>
                  <th className={`${table.th} text-right`}>Mức cảnh báo</th>
                  <th className={table.th}>Trạng thái</th>
                  <th className={`${table.th} text-right`}>Thao tác</th>
                </tr>
              </thead>
              <tbody className={table.body}>
                {filtered.length === 0 ? (
                  <EmptyRow colSpan={5}>
                    {items.length === 0 ? 'Chưa có sản phẩm nào.' : 'Không có sản phẩm phù hợp bộ lọc.'}
                  </EmptyRow>
                ) : (
                  filtered.map((item) => {
                    const status = statusOf(item);
                    return (
                      <tr className={table.row} key={item.product?._id || item.product}>
                        <td className={table.td}>
                          <div className="flex min-w-0 max-w-[280px] items-center gap-3">
                            <ProductImage
                              src={item.product?.images?.[0]}
                              alt=""
                              className="h-10 w-10 shrink-0 rounded-md bg-surface-subtle [&_span]:hidden [&_svg]:h-4 [&_svg]:w-4"
                            />
                            <span className="truncate font-semibold text-ink">{item.product?.name || '-'}</span>
                          </div>
                        </td>
                        <td className={`${table.td} whitespace-nowrap text-right`}>
                          <span
                            className={`font-display text-base font-bold ${status.tone === 'danger' ? 'text-sale' : status.tone === 'warning' ? 'text-amber-700' : 'text-ink'}`}
                          >
                            {item.stock}
                          </span>
                          {item.product?.unit && <span className="ml-1 text-xs text-ink-muted">{item.product.unit}</span>}
                        </td>
                        <td className={`${table.td} text-right text-ink-muted`}>{item.lowStockAt ?? DEFAULT_LOW_STOCK_AT}</td>
                        <td className={table.td}>
                          <Badge tone={status.tone} dot>
                            {status.label}
                          </Badge>
                        </td>
                        <td className={`${table.td} text-right`}>
                          <Button type="button" variant="secondary" size="sm" className="px-2.5" icon={PencilLine} onClick={() => openEdit(item)}>
                            Cập nhật
                          </Button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {!loading && filtered.length > 0 && (
          <div className="border-t border-surface-border px-5 py-3 text-xs text-ink-muted">
            Hiển thị {filtered.length} / {items.length} sản phẩm
          </div>
        )}
      </Panel>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title="Cập nhật tồn kho">
        {editing && (
          <form className="space-y-4" onSubmit={save}>
            <div className="flex items-center justify-between gap-3 rounded-lg border border-surface-border bg-surface-subtle px-4 py-3">
              <p className="min-w-0 truncate text-sm font-semibold text-ink">{editing.product?.name}</p>
              <p className="shrink-0 text-sm text-ink-muted">
                Đang tồn: <strong className="text-ink">{editing.stock}</strong> {editing.product?.unit}
              </p>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="inventory-adjustment" className={labelCls}>
                Điều chỉnh (+ nhập thêm, − xuất bớt)
              </label>
              <input
                id="inventory-adjustment"
                type="number"
                step="1"
                min={-editing.stock}
                placeholder="VD: 20 hoặc -3"
                value={form.adjustment}
                onChange={(e) => setForm((c) => ({ ...c, adjustment: e.target.value }))}
                className={inputCls}
              />
              <p className={`text-xs ${nextQuantity < 0 ? 'font-semibold text-sale' : 'text-ink-muted'}`}>
                Sau điều chỉnh: {nextQuantity} {editing.product?.unit || ''}
              </p>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="inventory-low-stock" className={labelCls}>
                Mức cảnh báo hết hàng <span className="text-sale">*</span>
              </label>
              <input
                id="inventory-low-stock"
                type="number"
                min="0"
                required
                value={form.lowStockAt}
                onChange={(e) => setForm((c) => ({ ...c, lowStockAt: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div className="flex justify-end gap-2 border-t border-surface-border pt-4">
              <Button type="button" variant="secondary" onClick={() => setEditing(null)}>
                Hủy
              </Button>
              <Button type="submit" disabled={saving || nextQuantity < 0}>
                {saving ? 'Đang lưu...' : 'Lưu'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </AdminPage>
  );
}
