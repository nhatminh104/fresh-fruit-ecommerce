import { useEffect, useMemo, useState } from 'react';
import { loadAdministrativeUnits } from '../../utils/address';

const selectCls =
  'w-full rounded-md border border-surface-border bg-white px-4 py-2.5 text-sm text-ink outline-none transition-all duration-200 hover:border-brand-300 focus:border-brand-400 focus:ring-2 focus:ring-brand-100 disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-ink-light';
const labelCls = 'mb-1.5 block text-xs font-bold uppercase tracking-wider text-ink-muted';

// Chọn Tỉnh/Thành phố rồi Phường/Xã thuộc tỉnh đó (địa giới 2 cấp). onChange({ province, ward }).
// Địa chỉ cũ (tên tỉnh/phường không còn trong danh mục) hiện lại để khách chọn theo đơn vị mới.
export default function LocationSelects({ province = '', ward = '', previous = '', onChange, idPrefix = 'address' }) {
  const [units, setUnits] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    loadAdministrativeUnits()
      .then((data) => alive && setUnits(data))
      .catch(() => alive && setError('Không tải được danh sách tỉnh/thành phố, vui lòng tải lại trang.'));
    return () => {
      alive = false;
    };
  }, []);

  const wards = useMemo(() => units?.find((item) => item.name === province)?.wards || [], [units, province]);
  const provinceValue = units?.some((item) => item.name === province) ? province : '';
  const wardValue = wards.includes(ward) ? ward : '';
  const outdated = Boolean(units && previous && (!provinceValue || !wardValue));

  return (
    <>
      <div className="w-full text-left">
        <label htmlFor={`${idPrefix}-province`} className={labelCls}>
          Tỉnh/Thành phố <span className="text-red-500">*</span>
        </label>
        <select
          id={`${idPrefix}-province`}
          required
          disabled={!units}
          value={provinceValue}
          onChange={(event) => onChange({ province: event.target.value, ward: '' })}
          className={selectCls}
        >
          <option value="">{units ? 'Chọn tỉnh/thành phố' : 'Đang tải...'}</option>
          {units?.map((item) => (
            <option key={item.name} value={item.name}>
              {item.name}
            </option>
          ))}
        </select>
      </div>
      <div className="w-full text-left">
        <label htmlFor={`${idPrefix}-ward`} className={labelCls}>
          Phường/Xã <span className="text-red-500">*</span>
        </label>
        <select
          id={`${idPrefix}-ward`}
          required
          disabled={!provinceValue}
          value={wardValue}
          onChange={(event) => onChange({ province: provinceValue, ward: event.target.value })}
          className={selectCls}
        >
          <option value="">{provinceValue ? 'Chọn phường/xã' : 'Chọn tỉnh/thành phố trước'}</option>
          {wards.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </div>
      {error && <p className="text-xs font-semibold text-red-600 sm:col-span-2">{error}</p>}
      {outdated && (
        <p className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800 sm:col-span-2">
          Địa chỉ cũ: <b>{previous}</b>. Đơn vị hành chính đã thay đổi, vui lòng chọn lại tỉnh/thành phố và phường/xã.
        </p>
      )}
    </>
  );
}
