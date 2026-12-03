import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Clock, EyeOff, MessageSquare, RefreshCw, Search, Star, Trash2, X } from 'lucide-react';
import { AdminPage, Badge, EmptyRow, FilterTabs, PageIntro, Panel, StatTile } from '../../components/admin/AdminUI';
import { inputCls, table, selectCls } from '../../components/admin/adminStyles';
import Loading from '../../components/common/Loading';
import ErrorMessage from '../../components/common/ErrorMessage';
import Button from '../../components/common/Button';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import Modal from '../../components/common/Modal';
import ProductImage from '../../components/common/ProductImage';
import RatingStars from '../../components/product/RatingStars';
import * as adminService from '../../services/adminService';
import { getErrorMessage } from '../../utils/errorMessage';

const PAGE_SIZE = 10;
const SEARCH_FIELDS = ['comment', 'product.name', 'user.fullName', 'user.email'];

const getNested = (item, path) => path.split('.').reduce((acc, key) => (acc == null ? acc : acc[key]), item);
const formatDate = (value) => (value ? new Date(value).toLocaleDateString('vi-VN') : '');

function ReviewCommentCell({ item }) {
  const [open, setOpen] = useState(false);
  const comment = item.comment || '';
  const isLong = comment.length > 80;
  return (
    <>
      <p className="line-clamp-2 max-w-xs whitespace-normal text-sm text-ink-muted">{comment || '-'}</p>
      {isLong && (
        <button type="button" onClick={() => setOpen(true)} className="mt-0.5 text-xs font-bold text-brand-600 hover:underline">
          Xem thêm
        </button>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title={`Đánh giá — ${item.product?.name || ''}`}>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
            <RatingStars rating={{ average: item.rating, count: 1 }} showCount={false} />
            <span className="font-semibold text-ink">{item.rating}/5</span>
            <span>· {item.user?.fullName || item.user?.email || 'Khách'}</span>
            <span className="text-ink-light">· {formatDate(item.createdAt)}</span>
          </div>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">{comment || 'Không có nội dung.'}</p>
        </div>
      </Modal>
    </>
  );
}

export default function Reviews() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [approval, setApproval] = useState('');
  const [rating, setRating] = useState('');
  const [page, setPage] = useState(1);
  const [actionLoading, setActionLoading] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await adminService.listAdmin('reviews');
      setItems(Array.isArray(data) ? data : data.items || []);
    } catch (loadError) {
      setError(getErrorMessage(loadError, 'Không thể tải dữ liệu quản trị.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim().toLowerCase()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, approval, rating]);

  const stats = useMemo(() => {
    const approved = items.filter((r) => r.isApproved).length;
    const sum = items.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
    return {
      total: items.length,
      approved,
      pending: items.length - approved,
      average: items.length ? (sum / items.length).toFixed(1) : '-',
    };
  }, [items]);

  const filtered = useMemo(() => {
    let result = items;
    if (debouncedSearch) {
      result = result.filter((item) =>
        SEARCH_FIELDS.some((field) => String(getNested(item, field) ?? '').toLowerCase().includes(debouncedSearch))
      );
    }
    if (approval) result = result.filter((item) => String(item.isApproved ?? '') === approval);
    if (rating) result = result.filter((item) => String(item.rating ?? '') === rating);
    return result;
  }, [items, debouncedSearch, approval, rating]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const hasQuery = Boolean(debouncedSearch) || Boolean(approval) || Boolean(rating);

  const runAction = async (key, item, run) => {
    setActionLoading(`${item._id}:${key}`);
    try {
      await run();
      await load();
    } catch (actionError) {
      setError(getErrorMessage(actionError, 'Thao tác thất bại.'));
    } finally {
      setActionLoading(null);
      setPendingDelete(null);
    }
  };

  const setApproved = (item, isApproved) =>
    runAction(isApproved ? 'approve' : 'unapprove', item, () => adminService.updateAdmin('reviews', item._id, { isApproved }));
  const remove = (item) => runAction('delete', item, () => adminService.deleteAdmin('reviews', item._id));

  const clearFilters = () => {
    setSearch('');
    setApproval('');
    setRating('');
  };

  const tabs = [
    { value: '', label: 'Tất cả', count: stats.total },
    { value: 'false', label: 'Chờ duyệt', count: stats.pending },
    { value: 'true', label: 'Đã duyệt', count: stats.approved },
  ];

  return (
    <AdminPage>
      <PageIntro
        actions={
          <Button type="button" variant="secondary" size="sm" icon={RefreshCw} onClick={load} disabled={loading}>
            {loading ? 'Đang tải...' : 'Làm mới'}
          </Button>
        }
      >
        Duyệt, ẩn hoặc xóa đánh giá của khách hàng
        {!loading && (
          <span className="ml-1 text-ink-light">
            · {hasQuery ? `${filtered.length}/${items.length}` : items.length} đánh giá
          </span>
        )}
      </PageIntro>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile icon={MessageSquare} label="Tổng đánh giá" value={stats.total} />
        <StatTile icon={Clock} label="Chờ duyệt" value={stats.pending} tone="warning" />
        <StatTile icon={Check} label="Đã duyệt" value={stats.approved} tone="info" />
        <StatTile icon={Star} label="Điểm trung bình" value={stats.average} tone="warning" />
      </div>

      {error && (
        <div className="flex flex-wrap items-center gap-3">
          <ErrorMessage message={error} />
          <Button type="button" variant="secondary" size="sm" onClick={load}>
            Thử lại
          </Button>
        </div>
      )}

      <Panel bodyClassName="">
        <div className="space-y-3 border-b border-surface-border p-4">
          <FilterTabs tabs={tabs} value={approval} onChange={setApproval} label="Lọc theo trạng thái duyệt" />
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-0 flex-1 basis-56 sm:max-w-xs">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-light" aria-hidden="true" />
              <input
                type="search"
                value={search}
                aria-label="Tìm kiếm"
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Tìm sản phẩm, khách hàng, nội dung..."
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
            <select
              value={rating}
              aria-label="Số sao"
              onChange={(event) => setRating(event.target.value)}
              className={selectCls}
            >
              <option value="">Số sao</option>
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={String(n)}>
                  {n} sao
                </option>
              ))}
            </select>
            {hasQuery && (
              <button type="button" onClick={clearFilters} className="text-xs font-bold text-brand-600 hover:underline">
                Xóa bộ lọc
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <Loading />
        ) : (
          <div className={table.wrap}>
            <table className={`${table.table} min-w-[860px]`}>
              <thead>
                <tr className={table.headRow}>
                  <th className={table.th}>Sản phẩm</th>
                  <th className={table.th}>Khách hàng</th>
                  <th className={table.th}>Đánh giá</th>
                  <th className={table.th}>Nội dung</th>
                  <th className={table.th}>Trạng thái</th>
                  <th className={`${table.th} text-right`}>Thao tác</th>
                </tr>
              </thead>
              <tbody className={table.body}>
                {items.length === 0 ? (
                  <EmptyRow colSpan={6}>Chưa có đánh giá nào.</EmptyRow>
                ) : filtered.length === 0 ? (
                  <EmptyRow colSpan={6}>Không tìm thấy kết quả phù hợp.</EmptyRow>
                ) : (
                  pageItems.map((item) => {
                    const busyKey = actionLoading?.startsWith(`${item._id}:`) ? actionLoading.split(':')[1] : null;
                    return (
                      <tr className={table.row} key={item._id}>
                        <td className={table.td}>
                          <div className="flex min-w-0 max-w-[220px] items-center gap-3">
                            <ProductImage
                              src={item.product?.images?.[0]}
                              alt=""
                              className="h-10 w-10 shrink-0 rounded-md bg-surface-subtle [&_span]:hidden [&_svg]:h-4 [&_svg]:w-4"
                            />
                            <span className="truncate font-semibold text-ink">{item.product?.name || '-'}</span>
                          </div>
                        </td>
                        <td className={table.td}>
                          <div className="flex min-w-0 max-w-[200px] items-center gap-2.5">
                            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-bold text-brand-700">
                              {(item.user?.fullName || item.user?.email || 'K')[0].toUpperCase()}
                            </span>
                            <span className="min-w-0">
                              <span className="block truncate font-semibold text-ink">{item.user?.fullName || 'Khách hàng'}</span>
                              {item.user?.email && <span className="block truncate text-xs text-ink-muted">{item.user.email}</span>}
                            </span>
                          </div>
                        </td>
                        <td className={`${table.td} whitespace-nowrap`}>
                          <RatingStars rating={{ average: item.rating, count: 1 }} showCount={false} />
                          <p className="mt-1 text-[11px] text-ink-light">{formatDate(item.createdAt)}</p>
                        </td>
                        <td className={table.td}>
                          <ReviewCommentCell item={item} />
                        </td>
                        <td className={table.td}>
                          {item.isApproved ? (
                            <Badge tone="brand" dot>
                              Đã duyệt
                            </Badge>
                          ) : (
                            <Badge tone="warning" dot>
                              Chờ duyệt
                            </Badge>
                          )}
                        </td>
                        <td className={table.td}>
                          <div className="flex justify-end gap-2 whitespace-nowrap">
                            {item.isApproved ? (
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                className="px-2.5"
                                icon={EyeOff}
                                disabled={Boolean(busyKey)}
                                onClick={() => setApproved(item, false)}
                              >
                                {busyKey === 'unapprove' ? '...' : 'Bỏ duyệt'}
                              </Button>
                            ) : (
                              <Button
                                type="button"
                                size="sm"
                                className="px-2.5"
                                icon={Check}
                                disabled={Boolean(busyKey)}
                                onClick={() => setApproved(item, true)}
                              >
                                {busyKey === 'approve' ? '...' : 'Duyệt'}
                              </Button>
                            )}
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="px-2 text-sale hover:bg-sale-light hover:text-sale"
                              disabled={Boolean(busyKey)}
                              onClick={() => setPendingDelete(item)}
                              aria-label="Xóa đánh giá"
                              title="Xóa"
                            >
                              {busyKey === 'delete' ? '...' : <Trash2 size={14} aria-hidden="true" />}
                            </Button>
                          </div>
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
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-surface-border px-5 py-3 text-xs text-ink-muted">
            <p>
              Hiển thị {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} / {filtered.length} đánh giá
            </p>
            {totalPages > 1 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage(safePage - 1)}
                  className="grid h-8 w-8 place-items-center rounded-md border border-surface-border bg-white text-ink hover:border-brand-400 disabled:opacity-40"
                  aria-label="Trang trước"
                >
                  <ChevronLeft size={14} />
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setPage(n)}
                    aria-current={n === safePage ? 'page' : undefined}
                    className={`h-8 min-w-8 rounded-md px-2 font-bold ${n === safePage ? 'bg-brand-500 text-white' : 'border border-surface-border bg-white text-ink hover:border-brand-400'}`}
                  >
                    {n}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage(safePage + 1)}
                  className="grid h-8 w-8 place-items-center rounded-md border border-surface-border bg-white text-ink hover:border-brand-400 disabled:opacity-40"
                  aria-label="Trang sau"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            )}
          </div>
        )}
      </Panel>

      {pendingDelete && (
        <ConfirmDialog
          open
          onClose={() => setPendingDelete(null)}
          onConfirm={() => remove(pendingDelete)}
          title="Xác nhận thao tác"
          message="Xóa đánh giá này? Hành động không thể hoàn tác."
          confirmLabel="Xóa"
          danger
        />
      )}
    </AdminPage>
  );
}
