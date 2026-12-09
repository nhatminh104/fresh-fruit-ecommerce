import Input from '../common/Input';
import LocationSelects from './LocationSelects';

// Các ô của một địa chỉ giao hàng (dùng ở Sổ địa chỉ và Checkout), đặt trong lưới 2 cột sm:grid-cols-2.
// value: { recipientName, phone, province, ward, streetAddress }; onChange(patch) nhận phần thay đổi.
export default function AddressFormFields({ value, onChange, idPrefix, previous = '' }) {
  const field = (name) => (event) => onChange({ [name]: event.target.value });
  return (
    <>
      <Input id={`${idPrefix}-recipient`} label="Người nhận" value={value.recipientName} onChange={field('recipientName')} required />
      <Input id={`${idPrefix}-phone`} label="Số điện thoại" type="tel" value={value.phone} onChange={field('phone')} required />
      <LocationSelects idPrefix={idPrefix} province={value.province} ward={value.ward} previous={previous} onChange={onChange} />
      <Input
        id={`${idPrefix}-street`}
        className="sm:col-span-2"
        label="Địa chỉ cụ thể"
        placeholder="Số nhà, tên đường"
        value={value.streetAddress}
        onChange={field('streetAddress')}
        required
      />
    </>
  );
}
