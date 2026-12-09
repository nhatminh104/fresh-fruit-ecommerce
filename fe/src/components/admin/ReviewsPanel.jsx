import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, EyeOff, MessageSquare, RefreshCw, Star, Trash2 } from 'lucide-react';
import { Badge, EmptyRow, FilterTabs, ListPagination, PageIntro, Panel, StatTile, SearchBox } from './AdminUI';
import { useListQuery } from '../../hooks/useListQuery';
import { table, selectCls } from './adminStyles';
import Loading from '../common/Loading';
import ErrorMessage from '../common/ErrorMessage';
import Button from '../common/Button';
import ConfirmDialog from '../common/ConfirmDialog';
import Modal from '../common/Modal';
import ProductImage from '../common/ProductImage';
import RatingStars from '../product/RatingStars';
import * as adminService from '../../services/adminService';
import { getErrorMessage } from '../../utils/errorMessage';
import { formatDate } from '../../utils/formatDate';

const SEARCH_FIELDS = ['comment', 'product.name', 'user.fullName', 'user.email'];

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

// Quản lý Đánh giá: hiển thị ngay khi khách gửi, Admin ẩn / hiện lại / xóa.
export default function ReviewsPanel() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [visibility, setVisibility] = useState('');
  const [rating, setRating] = useState('');
  const [actionLoading, setActionLoading] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await adminService.listAdmin('reviews');
      // Đánh giá cũ có thể chưa có isHidden: chuẩn hóa để lọc theo tab.
      setItems((Array.isArray(data) ? data : data.items || []).map((review) => ({ ...review, isHidden: Boolean(review.isHidden) })));
    } catch (loadError) {
      setError(getErrorMessage(loadError, 'Không thể tải dữ liệu quản trị.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const stats = useMemo(() => {
    const hidden = items.filter((r) => r.isHidden).length;
    const sum = items.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
    return {
      total: items.length,
      hidden,
      visible: items.length - hidden,
      average: items.length ? (sum / items.length).toFixed(1) : '-',
    };
  }, [items]);

  const { search, setSearch, filtered, pageItems, page, totalPages, from, to, setPage, hasQuery } = useListQuery(items, {
    searchFields: SEARCH_FIELDS,
    filters: { isHidden: visibility, rating },
  });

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

  const setHidden = (item, isHidden) =>
    runAction(isHidden ? 'hide' : 'show', item, () => adminService.updateAdmin('reviews', item._id, { isHidden }));
  const remove = (item) => runAction('delete', item, () => adminService.deleteAdmin('reviews', item._id));

  const clearFilters = () => {
    setSearch('');
    setVisibility('');
    setRating('');
  };

  const tabs = [
    { value: '', label: 'Tất cả', count: stats.total },
    { value: 'false', label: 'Đang hiển thị', count: stats.visible },
    { value: 'true', label: 'Đã ẩn', count: stats.hidden },
  ];

  return (
    <>
      <PageIntro
        actions={
          <Button type="button" variant="secondary" size="sm" icon={RefreshCw} onClick={load} disabled={loading}>
            {loading ? 'Đang tải...' : 'Làm mới'}
          </Button>
        }
      >
        Đánh giá hiển thị ngay khi khách gửi; ẩn hoặc xóa đánh giá không phù hợp
        {!loading && (
          <span className="ml-1 text-ink-light">
            · {hasQuery ? `${filtered.length}/${items.length}` : items.length} đánh giá
          </span>
        )}
      </PageIntro>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile icon={MessageSquare} label="Tổng đánh giá" value={stats.total} />
        <StatTile icon={Eye} label="Đang hiển thị" value={stats.visible} tone="info" />
        <StatTile icon={EyeOff} label="Đã ẩn" value={stats.hidden} tone="warning" />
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
          <FilterTabs tabs={tabs} value={visibility} onChange={setVisibility} label="Lọc theo trạng thái hiển thị" />
          <div className="flex flex-wrap items-center gap-3">
            <SearchBox value={search} onChange={setSearch} label="Tìm kiếm" placeholder="Tìm sản phẩm, khách hàng, nội dung..." className="min-w-0 flex-1 basis-56 sm:max-w-xs" />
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
                          {item.isHidden ? (
                            <Badge tone="neutral" dot>
                              Đã ẩn
                            </Badge>
                          ) : (
                            <Badge tone="brand" dot>
                              Đang hiển thị
                            </Badge>
                          )}
                        </td>
                        <td className={table.td}>
                          <div className="flex justify-end gap-2 whitespace-nowrap">
                            {item.isHidden ? (
                              <Button
                                type="button"
                                size="sm"
                                className="px-2.5"
                                icon={Eye}
                                disabled={Boolean(busyKey)}
                                onClick={() => setHidden(item, false)}
                              >
                                {busyKey === 'show' ? '...' : 'Hiện lại'}
                              </Button>
                            ) : (
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                className="px-2.5"
                                icon={EyeOff}
                                disabled={Boolean(busyKey)}
                                onClick={() => setHidden(item, true)}
                              >
                                {busyKey === 'hide' ? '...' : 'Ẩn'}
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

        {!loading && <ListPagination page={page} totalPages={totalPages} from={from} to={to} total={filtered.length} noun="đánh giá" onPage={setPage} />}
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
    </>
  );
}
