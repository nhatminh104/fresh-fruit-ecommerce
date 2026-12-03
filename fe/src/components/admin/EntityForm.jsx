import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import Button from '../common/Button';
import Loading from '../common/Loading';
import ErrorMessage from '../common/ErrorMessage';
import ProductImage from '../common/ProductImage';
import * as adminService from '../../services/adminService';
import { getErrorMessage } from '../../utils/errorMessage';
import { AdminPage, Panel } from './AdminUI';
import { inputCls, labelCls } from './adminStyles';

const id = (field) => `field-${field.key}`;

function Label({ field }) {
  return (
    <label htmlFor={id(field)} className={labelCls}>
      {field.label}
      {field.required && <span className="ml-0.5 text-sale">*</span>}
    </label>
  );
}

function Help({ text }) {
  return text ? <p className="mt-1.5 text-xs text-ink-muted">{text}</p> : null;
}

function ImageUrlsField({ field, value, onChange }) {
  const urls = String(value ?? '')
    .split(',')
    .map((url) => url.trim())
    .filter(Boolean);
  return (
    <div className="sm:col-span-2">
      <Label field={field} />
      <input
        id={id(field)}
        type="text"
        className={`${inputCls} mt-1.5`}
        value={value ?? ''}
        onChange={(event) => onChange(field.key, event.target.value)}
        placeholder={field.placeholder || 'https://... , https://...'}
      />
      <Help text={field.helpText} />
      {urls.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-3">
          {urls.slice(0, 6).map((url, index) => (
            <div key={`${url}-${index}`} className="relative">
              <ProductImage src={url} alt={`Ảnh ${index + 1}`} className="h-20 w-20 rounded-md border border-surface-border bg-surface-subtle" />
              {index === 0 && urls.length > 1 && (
                <span className="absolute bottom-1 left-1 rounded bg-brand-500 px-1.5 text-[10px] font-bold text-white">Ảnh chính</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Công tắc bật/tắt thay checkbox: nhãn bên trái, trạng thái chữ bên phải.
function Toggle({ field, value, onChange }) {
  const on = Boolean(value);
  return (
    <label htmlFor={id(field)} className="flex cursor-pointer items-center justify-between gap-4 rounded-md border border-surface-border px-4 py-3 hover:bg-surface-subtle sm:col-span-2">
      <span>
        <span className="block text-sm font-semibold text-ink">{field.label}</span>
        {field.helpText && <span className="block text-xs text-ink-muted">{field.helpText}</span>}
      </span>
      <span className="flex items-center gap-2">
        <span className="text-xs font-semibold text-ink-muted">{on ? 'Bật' : 'Tắt'}</span>
        <input id={id(field)} type="checkbox" role="switch" checked={on} onChange={(e) => onChange(field.key, e.target.checked)} className="peer sr-only" />
        <span className="relative h-6 w-11 rounded-full bg-surface-border transition-colors peer-checked:bg-brand-500 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-300 after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-5" aria-hidden="true" />
      </span>
    </label>
  );
}

function Field({ field, value, onChange }) {
  const update = (event) => onChange(field.key, event.target.value);

  if (field.type === 'images') return <ImageUrlsField field={field} value={value} onChange={onChange} />;
  if (field.type === 'checkbox') return <Toggle field={field} value={value} onChange={onChange} />;

  if (field.type === 'textarea') {
    return (
      <div className="sm:col-span-2">
        <Label field={field} />
        <textarea id={id(field)} className={`${inputCls} mt-1.5`} rows={4} required={field.required} value={value ?? ''} onChange={update} placeholder={field.placeholder} />
        <Help text={field.helpText} />
      </div>
    );
  }

  if (field.type === 'select') {
    return (
      <div>
        <Label field={field} />
        <select id={id(field)} className={`${inputCls} mt-1.5`} required={field.required} value={value ?? ''} onChange={update}>
          <option value="">-- Chọn --</option>
          {(field.options || []).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <Help text={field.helpText} />
      </div>
    );
  }

  return (
    <div>
      <Label field={field} />
      <input
        id={id(field)}
        type={field.type || 'text'}
        className={`${inputCls} mt-1.5`}
        required={field.required}
        value={value ?? ''}
        onChange={update}
        placeholder={field.placeholder}
        {...(field.type === 'number' ? { min: 0, step: 'any' } : {})}
      />
      <Help text={field.helpText} />
    </div>
  );
}

// Gom field liên tiếp cùng `section` thành một thẻ.
function groupBySection(fields, fallback) {
  const groups = [];
  for (const field of fields) {
    const section = field.section || fallback;
    const last = groups[groups.length - 1];
    if (last && last.section === section) last.items.push(field);
    else groups.push({ section, items: [field] });
  }
  return groups;
}

export default function EntityForm({ title, resource, fields, initial = {}, toPayload, afterSave }) {
  const { id: entityId } = useParams();
  const isEdit = Boolean(entityId);
  const navigate = useNavigate();
  const [form, setForm] = useState(initial);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const backTo = `/admin/${resource}`;

  useEffect(() => {
    if (!isEdit) return undefined;
    let active = true;
    adminService
      .getAdmin(resource, entityId)
      .then((item) => {
        if (!active) return;
        const next = {};
        for (const field of fields) next[field.key] = field.toForm ? field.toForm(item[field.key], item) : item[field.key];
        setForm(next);
      })
      .catch((requestError) => {
        if (active) setLoadError(getErrorMessage(requestError, 'Không thể tải dữ liệu.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entityId, resource]);

  const setField = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = toPayload ? toPayload(form) : form;
      const saved = isEdit ? await adminService.updateAdmin(resource, entityId, payload) : await adminService.createAdmin(resource, payload);
      navigate(afterSave ? afterSave(saved) : backTo);
    } catch (saveError) {
      setError(getErrorMessage(saveError, 'Không thể lưu dữ liệu.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loading />;

  // Không hiện form khi tải dữ liệu cũ thất bại, tránh lưu đè bằng giá trị mặc định.
  if (loadError)
    return (
      <AdminPage className="max-w-3xl">
        <ErrorMessage message={loadError} />
        <Button type="button" variant="secondary" size="sm" icon={ArrowLeft} onClick={() => navigate(backTo)}>
          Quay lại danh sách
        </Button>
      </AdminPage>
    );

  return (
    <AdminPage className="max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={() => navigate(backTo)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-muted hover:text-brand-700">
          <ArrowLeft size={16} aria-hidden="true" /> Quay lại danh sách
        </button>
        <p className="text-xs text-ink-muted">
          Trường có <span className="text-sale">*</span> là bắt buộc
        </p>
      </div>

      {error && <ErrorMessage message={error} />}

      <form className="space-y-5" onSubmit={submit}>
        {groupBySection(fields, `Thông tin ${title.toLowerCase()}`).map((group) => (
          <Panel key={group.section} title={group.section}>
            <div className="grid gap-4 sm:grid-cols-2">
              {group.items.map((field) => (
                <Field key={field.key} field={field} value={form[field.key]} onChange={setField} />
              ))}
            </div>
          </Panel>
        ))}

        <div className="sticky bottom-0 z-10 -mx-4 flex justify-end gap-3 border-t border-surface-border bg-white/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border sm:shadow-subtle">
          <Button type="button" variant="secondary" onClick={() => navigate(backTo)}>
            Hủy
          </Button>
          <Button type="submit" icon={Save} loading={saving}>
            {saving ? 'Đang lưu...' : isEdit ? 'Lưu thay đổi' : `Tạo ${title.toLowerCase()}`}
          </Button>
        </div>
      </form>
    </AdminPage>
  );
}
