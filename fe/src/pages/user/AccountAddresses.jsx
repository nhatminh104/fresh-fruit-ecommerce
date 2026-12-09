import { useEffect, useState } from 'react';
import { MapPin, Pencil, Phone, Plus, Trash2 } from 'lucide-react';
import AccountLayout from '../../layouts/AccountLayout';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import EmptyState from '../../components/common/EmptyState';
import Loading from '../../components/common/Loading';
import ErrorMessage from '../../components/common/ErrorMessage';
import * as addressService from '../../services/addressService';
import { getErrorMessage } from '../../utils/errorMessage';
import { useToast } from '../../contexts/ToastContext';
import AddressFormFields from '../../components/address/AddressFormFields';
import { formatAddress } from '../../utils/address';

const empty = {
  recipientName: '',
  phone: '',
  province: '',
  ward: '',
  streetAddress: '',
  isDefault: false,
};
const PICKED = ['recipientName', 'phone', 'province', 'ward', 'streetAddress', 'isDefault'];

export default function AccountAddresses() {
  const toast = useToast();
  const [addresses, setAddresses] = useState([]);
  const [form, setForm] = useState(empty);
  const [editingId, setEditingId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [pendingDelete, setPendingDelete] = useState(null);
  // Địa chỉ đang sửa theo địa giới cũ (còn Quận/Huyện): hiện lại để khách chọn theo đơn vị mới.
  const [previousLocation, setPreviousLocation] = useState('');

  const load = () =>
    addressService
      .getAddresses()
      .then((response) => setAddresses(response.data.data))
      .catch((requestError) => setError(getErrorMessage(requestError, 'Không thể tải địa chỉ.')))
      .finally(() => setLoading(false));

  useEffect(() => {
    load();
  }, []);

  const update = (field) => (event) =>
    setForm((current) => ({
      ...current,
      [field]: event.target.type === 'checkbox' ? event.target.checked : event.target.value,
    }));

  const reset = () => {
    setForm(empty);
    setEditingId(null);
    setPreviousLocation('');
    setFormOpen(false);
  };

  const startCreate = () => {
    setForm(empty);
    setEditingId(null);
    setPreviousLocation('');
    setFormOpen(true);
  };

  const startEdit = (address) => {
    setEditingId(address._id);
    setForm(Object.fromEntries(PICKED.map((field) => [field, address[field] ?? empty[field]])));
    setPreviousLocation([address.ward, address.district, address.province].filter(Boolean).join(', '));
    setFormOpen(true);
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editingId) await addressService.updateAddress(editingId, form);
      else await addressService.createAddress(form);
      toast.success(editingId ? 'Đã cập nhật địa chỉ.' : 'Đã thêm địa chỉ mới.');
      reset();
      await load();
    } catch (saveError) {
      setError(
        getErrorMessage(saveError, editingId ? 'Không thể cập nhật địa chỉ.' : 'Không thể thêm địa chỉ.')
      );
    } finally {
      setSaving(false);
    }
  };

  // Backend tự bỏ cờ mặc định ở địa chỉ khác khi một địa chỉ được đặt mặc định.
  const makeDefault = async (id) => {
    setError('');
    try {
      await addressService.updateAddress(id, { isDefault: true });
      toast.success('Đã đặt làm địa chỉ mặc định.');
      await load();
    } catch (saveError) {
      setError(getErrorMessage(saveError, 'Không thể cập nhật địa chỉ.'));
    }
  };

  const remove = async () => {
    try {
      await addressService.deleteAddress(pendingDelete);
      if (editingId === pendingDelete) reset();
      await load();
    } catch (deleteError) {
      setError(getErrorMessage(deleteError, 'Không thể xóa địa chỉ.'));
    } finally {
      setPendingDelete(null);
    }
  };

  return (
    <AccountLayout
      title="Sổ địa chỉ"
      actions={
        <Button icon={Plus} onClick={startCreate}>
          Thêm địa chỉ
        </Button>
      }
    >
      {error && !formOpen && <ErrorMessage className="mb-5" message={error} />}
      {loading ? (
        <Loading />
      ) : addresses.length === 0 ? (
        <EmptyState
          icon={MapPin}
          title="Bạn chưa có địa chỉ nào"
          description="Thêm địa chỉ giao hàng để đặt hàng nhanh hơn."
         
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {addresses.map((address) => (
            <article
              key={address._id}
              className={`flex flex-col rounded-lg border p-4 ${
                address.isDefault ? 'border-brand-400 bg-brand-50/40' : 'border-surface-border'
              }`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-base font-bold text-ink">{address.recipientName}</h3>
                {address.isDefault && (
                  <span className="rounded-full bg-brand-500 px-2.5 py-0.5 text-[11px] font-bold text-white">Mặc định</span>
                )}
              </div>
              <p className="mt-2 flex items-center gap-2 text-sm text-ink-muted">
                <Phone size={14} className="shrink-0 text-ink-light" aria-hidden="true" /> {address.phone}
              </p>
              <p className="mt-1 flex items-start gap-2 text-sm text-ink-muted">
                <MapPin size={14} className="mt-0.5 shrink-0 text-ink-light" aria-hidden="true" />
                <span>
                  {formatAddress(address)}
                </span>
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-surface-border pt-3">
                <Button size="sm" variant="secondary" icon={Pencil} onClick={() => startEdit(address)}>
                  Sửa
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  icon={Trash2}
                  className="text-red-600 hover:bg-red-50 hover:text-red-700"
                  onClick={() => setPendingDelete(address._id)}
                >
                  Xóa
                </Button>
                {!address.isDefault && (
                  <Button size="sm" variant="outline" className="ml-auto" onClick={() => makeDefault(address._id)}>
                    Đặt làm mặc định
                  </Button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal open={formOpen} onClose={reset} title={editingId ? 'Chỉnh sửa địa chỉ' : 'Thêm địa chỉ'} maxWidth="max-w-2xl">
        <form className="-mx-1 grid max-h-[75vh] gap-4 overflow-y-auto px-1 pb-1 sm:grid-cols-2" onSubmit={submit}>
          {error && <ErrorMessage className="sm:col-span-2" message={error} />}
          <AddressFormFields
            idPrefix="account-address"
            value={form}
            previous={previousLocation}
            onChange={(patch) => setForm((current) => ({ ...current, ...patch }))}
          />
          <label className="flex items-center gap-2 text-sm text-ink sm:col-span-2">
            <input
              type="checkbox"
              className="h-4 w-4 accent-brand-500"
              checked={form.isDefault}
              onChange={update('isDefault')}
            />
            Đặt làm mặc định
          </label>
          <div className="flex justify-end gap-3 border-t border-surface-border pt-4 sm:col-span-2">
            <Button type="button" variant="secondary" onClick={reset}>
              Hủy
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Đang lưu...' : editingId ? 'Lưu thay đổi' : 'Thêm địa chỉ'}
            </Button>
          </div>
        </form>
      </Modal>
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={remove}
        title="Xóa địa chỉ"
        message="Xóa địa chỉ giao hàng này? Hành động không thể hoàn tác."
        confirmLabel="Xóa"
        danger
      />
    </AccountLayout>
  );
}
