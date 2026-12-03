import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus, RefreshCw, Search, X } from 'lucide-react';
import { AdminPage, EmptyRow, ListPagination, PageIntro, Panel } from './AdminUI';
import { useListQuery } from '../../hooks/useListQuery';
import { getNested } from '../../utils/listQuery';
import { inputCls, table, selectCls } from './adminStyles';
import Loading from '../common/Loading';
import ErrorMessage from '../common/ErrorMessage';
import Button from '../common/Button';
import ConfirmDialog from '../common/ConfirmDialog';
import * as adminService from '../../services/adminService';
import { getErrorMessage } from '../../utils/errorMessage';
import { formatCurrency } from '../../utils/formatCurrency';


const display = (value, column) => {
  if (value === null || value === undefined || value === '') return '-';
  if (typeof value === 'boolean') return value ? 'Có' : 'Không';
  if (column?.format) return column.format(value);
  if (column?.type === 'currency') return formatCurrency(Number(value) || 0);
  if (column?.type === 'date' || (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value))) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('vi-VN');
  }
  if (typeof value === 'object')
    return value.name || value.fullName || value.email || value.code || value.productName || '-';
  return String(value);
};


export default function AdminDataPage({
  title,
  resource,
  columns,
  actions = [],
  editPath = null,
  createPath = null,
  searchFields = [],
  filters = [],
  noun = 'bản ghi',
  description,
}) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filterValues, setFilterValues] = useState({});
  const [actionLoading, setActionLoading] = useState(null);
  const [pendingAction, setPendingAction] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await adminService.listAdmin(resource);
      setItems(Array.isArray(data) ? data : data.items || []);
    } catch (loadError) {
      setError(getErrorMessage(loadError, 'Không thể tải dữ liệu quản trị.'));
    } finally {
      setLoading(false);
    }
  }, [resource]);
  useEffect(() => {
    load();
  }, [load]);

  const { search, setSearch, filtered, pageItems, page, totalPages, from, to, setPage, hasQuery } = useListQuery(items, { searchFields, filters: filterValues });


  const executeAction = async (action, item) => {
    setActionLoading(`${item._id || item.id}:${action.label}`);
    try {
      await action.run(item, adminService);
      await load();
    } catch (actionError) {
      setError(getErrorMessage(actionError, 'Thao tác thất bại.'));
    } finally {
      setActionLoading(null);
      setPendingAction(null);
    }
  };

  const runAction = (action, item) => {
    if (action.confirm) {
      setPendingAction({ action, item });
      return;
    }
    executeAction(action, item);
  };

  const clearFilters = () => {
    setSearch('');
    setFilterValues({});
  };

  const colSpan = columns.length + 1;

  return (
    <AdminPage>
      <PageIntro
        actions={
          <>
            <Button type="button" variant="secondary" size="sm" icon={RefreshCw} onClick={load} disabled={loading}>
              {loading ? 'Đang tải...' : 'Làm mới'}
            </Button>
            {createPath && (
              <Link className="inline-flex items-center gap-1.5 rounded-md bg-brand-500 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-brand-600" to={createPath}>
                <Plus size={14} aria-hidden="true" /> Thêm mới
              </Link>
            )}
          </>
        }
      >
        {description || title}
        {!loading && (
          <span className="ml-1 text-ink-light">
            · {hasQuery ? `${filtered.length}/${items.length}` : items.length} {noun}
          </span>
        )}
      </PageIntro>

      {error && (
        <div className="flex flex-wrap items-center gap-3">
          <ErrorMessage message={error} />
          <Button type="button" variant="secondary" size="sm" onClick={load}>
            Thử lại
          </Button>
        </div>
      )}

      <Panel bodyClassName="">
        {(searchFields.length > 0 || filters.length > 0) && (
          <div className="flex flex-wrap items-center gap-3 border-b border-surface-border p-4">
            {searchFields.length > 0 && (
              <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-light" aria-hidden="true" />
                <input
                  type="search"
                  value={search}
                  aria-label="Tìm kiếm"
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Tìm kiếm..."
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
            )}
            {filters.map((filter) => (
              <select
                key={filter.key}
                value={filterValues[filter.key] || ''}
                aria-label={filter.label || filter.key}
                onChange={(event) => setFilterValues((current) => ({ ...current, [filter.key]: event.target.value }))}
                className={selectCls}
              >
                <option value="">{filter.label || `Tất cả ${filter.key}`}</option>
                {filter.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            ))}
            {hasQuery && (
              <button type="button" onClick={clearFilters} className="text-xs font-bold text-brand-600 hover:underline">
                Xóa bộ lọc
              </button>
            )}
          </div>
        )}

        {loading ? (
          <Loading />
        ) : (
          <div className={table.wrap}>
            <table className={`${table.table} min-w-[720px]`}>
              <thead>
                <tr className={table.headRow}>
                  {columns.map((column) => (
                    <th className={`${table.th} ${column.align === 'right' ? 'text-right' : ''}`} key={column.key}>
                      {column.label}
                    </th>
                  ))}
                  <th className={`${table.th} text-right`}>Thao tác</th>
                </tr>
              </thead>
              <tbody className={table.body}>
                {items.length === 0 ? (
                  <EmptyRow colSpan={colSpan}>Chưa có dữ liệu.</EmptyRow>
                ) : filtered.length === 0 ? (
                  <EmptyRow colSpan={colSpan}>Không tìm thấy kết quả phù hợp.</EmptyRow>
                ) : (
                  pageItems.map((item) => (
                    <tr className={table.row} key={item._id || item.id}>
                      {columns.map((column) => (
                        <td className={`${table.td} max-w-[280px] truncate ${column.align === 'right' ? 'text-right' : ''} ${column.className || ''}`} key={column.key}>
                          {column.render ? column.render(item) : display(getNested(item, column.key), column)}
                        </td>
                      ))}
                      <td className={table.td}>
                        <div className="flex flex-wrap justify-end gap-2">
                          {editPath && (
                            <Link
                              className="inline-flex items-center gap-1 rounded-md border border-surface-border px-2.5 py-1.5 text-xs font-bold text-ink transition-colors hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700"
                              to={editPath(item)}
                            >
                              <Pencil size={12} aria-hidden="true" /> Sửa
                            </Link>
                          )}
                          {actions
                            .filter((action) => !action.hidden || !action.hidden(item))
                            .map((action) => {
                              const busy = actionLoading === `${item._id || item.id}:${action.label}`;
                              return (
                                <Button
                                  type="button"
                                  variant={action.variant || 'secondary'}
                                  size="sm"
                                  className="px-2.5"
                                  key={action.label}
                                  disabled={busy}
                                  onClick={() => runAction(action, item)}
                                >
                                  {busy ? '...' : action.label}
                                </Button>
                              );
                            })}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {!loading && <ListPagination page={page} totalPages={totalPages} from={from} to={to} total={filtered.length} noun={noun} onPage={setPage} />}
      </Panel>

      {pendingAction && (
        <ConfirmDialog
          open
          onClose={() => setPendingAction(null)}
          onConfirm={() => executeAction(pendingAction.action, pendingAction.item)}
          title={pendingAction.action.confirmTitle || 'Xác nhận thao tác'}
          message={
            typeof pendingAction.action.confirm === 'function'
              ? pendingAction.action.confirm(pendingAction.item)
              : pendingAction.action.confirm
          }
          confirmLabel={pendingAction.action.confirmLabel || 'Xác nhận'}
          danger={Boolean(pendingAction.action.danger)}
        />
      )}
    </AdminPage>
  );
}
