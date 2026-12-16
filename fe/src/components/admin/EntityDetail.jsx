import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Pencil, Trash2 } from 'lucide-react';
import { AdminPage } from './AdminUI';
import { DELETE_CONFIRM } from './deleteActions';
import Button from '../common/Button';
import ConfirmDialog from '../common/ConfirmDialog';
import ErrorMessage from '../common/ErrorMessage';
import Loading from '../common/Loading';
import { useToast } from '../../contexts/ToastContext';
import { useAdminCounters } from '../../hooks/useAdminCounters';
import { deleteAdmin, getAdmin, updateAdmin } from '../../services/adminService';
import { getErrorMessage } from '../../utils/errorMessage';

export function InfoItem({ label, children, className = '' }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <dt className="text-xs font-semibold text-ink-muted">{label}</dt>
      <dd className="mt-1 break-words text-sm text-ink">{children}</dd>
    </div>
  );
}

// Khung trang chi tiết sản phẩm / danh mục / voucher: tải bản ghi theo :id, nút Sửa, Ẩn/Hiện lại, Xóa.
// children(item, related) vẽ nội dung; loadRelated(item) tải dữ liệu liên quan (hàm cố định, khai báo ngoài component).
export default function EntityDetail({ resource, loadRelated, hideLabel = 'Ẩn', showLabel = 'Hiện lại', children }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { refreshCounters } = useAdminCounters();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const backTo = `/admin/${resource}`;

  const load = useCallback(async () => {
    setError('');
    try {
      const item = await getAdmin(resource, id);
      setData({ item, related: await loadRelated(item) });
    } catch (loadError) {
      setError(getErrorMessage(loadError, 'Không thể tải chi tiết.'));
    }
  }, [resource, id, loadRelated]);

  useEffect(() => {
    load();
  }, [load]);

  const item = data?.item;
  const hidden = item?.isActive === false;

  const toggleActive = async () => {
    setBusy(true);
    try {
      await updateAdmin(resource, id, { isActive: hidden });
      toast.success('Đã cập nhật trạng thái.');
      refreshCounters();
      await load();
    } catch (actionError) {
      toast.error(getErrorMessage(actionError, 'Không thể cập nhật.'));
    } finally {
      setBusy(false);
    }
  };

  // Xóa xong quay về danh sách (AdminLayout tự làm mới số đếm khi đổi trang).
  const remove = async () => {
    setBusy(true);
    try {
      await deleteAdmin(resource, id);
      toast.success('Đã xóa.');
      navigate(backTo, { replace: true });
    } catch (actionError) {
      toast.error(getErrorMessage(actionError, 'Không thể xóa.'));
      setBusy(false);
      setConfirming(false);
    }
  };

  return (
    <AdminPage className="max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to={backTo} className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-muted transition-colors hover:text-brand-600">
          <ArrowLeft size={16} aria-hidden="true" /> Quay lại danh sách
        </Link>
        {item && !error && (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" icon={Pencil} disabled={busy} onClick={() => navigate(`${backTo}/${id}/edit`)}>
              Sửa
            </Button>
            <Button variant="secondary" size="sm" icon={hidden ? Eye : EyeOff} disabled={busy} onClick={toggleActive}>
              {hidden ? showLabel : hideLabel}
            </Button>
            <Button variant="danger" size="sm" icon={Trash2} disabled={busy} onClick={() => setConfirming(true)}>
              Xóa
            </Button>
          </div>
        )}
      </div>

      {error ? (
        <div className="flex flex-wrap items-center gap-3">
          <ErrorMessage message={error} />
          <Button variant="secondary" size="sm" onClick={load}>
            Thử lại
          </Button>
        </div>
      ) : !item ? (
        <Loading />
      ) : (
        children(item, data.related)
      )}

      {item && (
        <ConfirmDialog
          open={confirming}
          onClose={() => setConfirming(false)}
          onConfirm={remove}
          title={DELETE_CONFIRM[resource].title}
          message={DELETE_CONFIRM[resource].message(item)}
          confirmLabel="Xóa"
          danger
        />
      )}
    </AdminPage>
  );
}
