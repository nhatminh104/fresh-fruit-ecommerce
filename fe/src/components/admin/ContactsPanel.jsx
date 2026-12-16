import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Inbox, MailQuestion, RefreshCw, Reply } from 'lucide-react';
import { Badge, EmptyRow, FilterTabs, ListPagination, PageIntro, Panel, StatTile, SearchBox } from './AdminUI';
import { table } from './adminStyles';
import Loading from '../common/Loading';
import ErrorMessage from '../common/ErrorMessage';
import Button from '../common/Button';
import Modal from '../common/Modal';
import { useListQuery } from '../../hooks/useListQuery';
import { useToast } from '../../contexts/ToastContext';
import * as adminService from '../../services/adminService';
import { useAdminCounters } from '../../hooks/useAdminCounters';
import { getErrorMessage } from '../../utils/errorMessage';
import { formatDateTime } from '../../utils/formatDate';

const SEARCH_FIELDS = ['subject', 'message', 'user.fullName', 'user.email'];

// Hộp thư Liên hệ: khách đã đăng nhập gửi Chủ đề + Nội dung; Admin trả lời, khách xem ở trang Liên hệ.
export default function ContactsPanel() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [answered, setAnswered] = useState('');
  const [replying, setReplying] = useState(null);
  const [reply, setReply] = useState('');
  const [saving, setSaving] = useState(false);
  const [replyError, setReplyError] = useState('');
  const { refreshCounters } = useAdminCounters();

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await adminService.listAdmin('contacts');
      setItems((Array.isArray(data) ? data : []).map((item) => ({ ...item, answered: Boolean(item.repliedAt) })));
    } catch (loadError) {
      setError(getErrorMessage(loadError, 'Không thể tải yêu cầu liên hệ.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const stats = useMemo(() => {
    const done = items.filter((item) => item.answered).length;
    return { total: items.length, answered: done, open: items.length - done };
  }, [items]);

  const { search, setSearch, filtered, pageItems, page, totalPages, from, to, setPage, hasQuery } = useListQuery(items, {
    searchFields: SEARCH_FIELDS,
    filters: { answered },
  });

  const openReply = (item) => {
    setReplying(item);
    setReply(item.reply || '');
    setReplyError('');
  };

  const submitReply = async (event) => {
    event.preventDefault();
    if (!reply.trim()) {
      setReplyError('Vui lòng nhập nội dung phản hồi.');
      return;
    }
    setSaving(true);
    setReplyError('');
    try {
      await adminService.updateAdmin('contacts', replying._id, { reply: reply.trim() });
      toast.success('Đã gửi phản hồi cho khách hàng.');
      setReplying(null);
      refreshCounters();
      await load();
    } catch (saveError) {
      setReplyError(getErrorMessage(saveError, 'Không thể gửi phản hồi.'));
    } finally {
      setSaving(false);
    }
  };

  const tabs = [
    { value: '', label: 'Tất cả', count: stats.total },
    { value: 'false', label: 'Chờ trả lời', count: stats.open },
    { value: 'true', label: 'Đã trả lời', count: stats.answered },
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
        Yêu cầu hỗ trợ khách gửi từ trang Liên hệ; phản hồi hiển thị trong trang Liên hệ của khách
      </PageIntro>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatTile icon={Inbox} label="Tổng yêu cầu" value={stats.total} />
        <StatTile icon={MailQuestion} label="Chờ trả lời" value={stats.open} tone="warning" />
        <StatTile icon={CheckCircle2} label="Đã trả lời" value={stats.answered} tone="info" />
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
          <FilterTabs tabs={tabs} value={answered} onChange={setAnswered} label="Lọc theo trạng thái trả lời" />
          <SearchBox value={search} onChange={setSearch} label="Tìm kiếm liên hệ" placeholder="Tìm chủ đề, nội dung, khách hàng..." className="min-w-0 sm:max-w-xs" />
        </div>

        {loading ? (
          <Loading />
        ) : (
          <div className={table.wrap}>
            <table className={`${table.table} min-w-[820px]`}>
              <thead>
                <tr className={table.headRow}>
                  <th className={table.th}>Khách hàng</th>
                  <th className={table.th}>Yêu cầu</th>
                  <th className={table.th}>Ngày gửi</th>
                  <th className={table.th}>Trạng thái</th>
                  <th className={`${table.th} text-right`}>Thao tác</th>
                </tr>
              </thead>
              <tbody className={table.body}>
                {items.length === 0 ? (
                  <EmptyRow colSpan={5}>Chưa có yêu cầu liên hệ nào.</EmptyRow>
                ) : filtered.length === 0 ? (
                  <EmptyRow colSpan={5}>{hasQuery ? 'Không tìm thấy kết quả phù hợp.' : 'Không có yêu cầu nào.'}</EmptyRow>
                ) : (
                  pageItems.map((item) => (
                    <tr className={table.row} key={item._id}>
                      <td className={table.td}>
                        <span className="block max-w-[200px] truncate font-semibold text-ink">{item.user?.fullName || 'Khách hàng'}</span>
                        {item.user?.email && <span className="block max-w-[200px] truncate text-xs text-ink-muted">{item.user.email}</span>}
                        {item.user?.phone && <span className="block text-xs text-ink-muted">{item.user.phone}</span>}
                      </td>
                      <td className={table.td}>
                        <p className="max-w-sm truncate font-semibold text-ink">{item.subject}</p>
                        <p className="line-clamp-2 max-w-sm whitespace-normal text-sm text-ink-muted">{item.message}</p>
                      </td>
                      <td className={`${table.td} whitespace-nowrap text-ink-muted`}>{formatDateTime(item.createdAt)}</td>
                      <td className={table.td}>
                        {item.answered ? (
                          <Badge tone="brand" dot>
                            Đã trả lời
                          </Badge>
                        ) : (
                          <Badge tone="warning" dot>
                            Chờ trả lời
                          </Badge>
                        )}
                      </td>
                      <td className={`${table.td} text-right`}>
                        <Button
                          type="button"
                          size="sm"
                          variant={item.answered ? 'secondary' : 'primary'}
                          className="px-2.5"
                          icon={Reply}
                          onClick={() => openReply(item)}
                        >
                          {item.answered ? 'Xem / sửa' : 'Trả lời'}
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {!loading && <ListPagination page={page} totalPages={totalPages} from={from} to={to} total={filtered.length} noun="yêu cầu" onPage={setPage} />}
      </Panel>

      <Modal open={Boolean(replying)} onClose={saving ? undefined : () => setReplying(null)} title={replying?.subject || 'Liên hệ'} maxWidth="max-w-xl">
        {replying && (
          <form onSubmit={submitReply} className="space-y-4">
            <div className="rounded-md bg-surface-subtle p-4">
              <p className="text-xs text-ink-muted">
                <span className="font-semibold text-ink">{replying.user?.fullName || 'Khách hàng'}</span>
                {replying.user?.email && ` · ${replying.user.email}`} · {formatDateTime(replying.createdAt)}
              </p>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink">{replying.message}</p>
            </div>
            {replyError && <ErrorMessage message={replyError} />}
            <div>
              <label htmlFor="contact-reply" className="mb-1.5 block text-xs font-bold text-ink-muted">
                Phản hồi của cửa hàng *
              </label>
              <textarea
                id="contact-reply"
                rows={5}
                maxLength={2000}
                value={reply}
                onChange={(event) => setReply(event.target.value)}
                placeholder="Nội dung trả lời khách hàng..."
                className="w-full rounded-md border border-surface-border bg-white p-3 text-sm text-ink outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
              />
              {replying.repliedAt && (
                <p className="mt-1 text-xs text-ink-muted">Đã trả lời lúc {formatDateTime(replying.repliedAt)}; gửi lại sẽ thay câu trả lời cũ.</p>
              )}
            </div>
            <div className="flex justify-end gap-3">
              <Button type="button" variant="secondary" onClick={() => setReplying(null)} disabled={saving}>
                Đóng
              </Button>
              <Button type="submit" loading={saving} disabled={saving || !reply.trim()} icon={Reply}>
                Gửi phản hồi
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
