import { useEffect, useState } from 'react';
import { ImagePlus, Star, X } from 'lucide-react';
import ProductImage from '../common/ProductImage';
import { uploadImage } from '../../services/adminService';
import { getErrorMessage } from '../../utils/errorMessage';
import { IMAGE_TYPES, MAX_IMAGE_MB, imageFileError, moveToFront, removeAt } from '../../utils/imageFiles';
import { labelCls } from './adminStyles';

// Chọn ảnh từ máy, tải lên backend rồi giữ đường dẫn "/uploads/..." trong form.
// value: mảng đường dẫn. field.multiple === false thì chỉ giữ 1 ảnh (ảnh danh mục).
// onChange nhận cả hàm cập nhật (giá trị hiện tại -> mới); onUploadingChange báo form đang tải để chặn Lưu.
export default function ImageUploadField({ field, value, onChange, onUploadingChange }) {
  const images = Array.isArray(value) ? value : [];
  const multiple = field.multiple !== false;
  const max = multiple ? field.max || 6 : 1;
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const inputId = `field-${field.key}`;

  useEffect(() => {
    onUploadingChange?.(field.key, uploading);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uploading, field.key]);

  const pick = async (event) => {
    const files = [...(event.target.files || [])];
    event.target.value = '';
    if (!files.length) return;
    const invalid = files.map(imageFileError).find(Boolean);
    if (invalid) {
      setError(invalid);
      return;
    }
    const room = multiple ? max - images.length : 1;
    if (room <= 0) {
      setError(`Tối đa ${max} ảnh`);
      return;
    }

    setError('');
    setUploading(true);
    try {
      const uploaded = [];
      for (const file of files.slice(0, room)) uploaded.push((await uploadImage(file)).url);
      // Nối vào giá trị mới nhất của form, không dùng `images` lúc bắt đầu tải:
      // admin có thể đã xóa/đổi thứ tự ảnh trong lúc chờ, dùng bản cũ sẽ làm ảnh đã xóa quay lại.
      onChange(field.key, multiple ? (current) => [...(Array.isArray(current) ? current : []), ...uploaded].slice(0, max) : uploaded.slice(0, 1));
      if (files.length > room) setError(`Chỉ thêm được ${room} ảnh, tối đa ${max} ảnh`);
    } catch (uploadError) {
      setError(getErrorMessage(uploadError, 'Không tải được ảnh lên.'));
    } finally {
      setUploading(false);
    }
  };

  const canAdd = !multiple || images.length < max;
  return (
    <div className="sm:col-span-2">
      <span className={labelCls}>
        {field.label}
        {field.required && <span className="ml-0.5 text-sale">*</span>}
      </span>
      <div className="mt-2 flex flex-wrap gap-3">
        {images.map((url, index) => (
          <div key={url} className="relative">
            <ProductImage src={url} alt={`Ảnh ${index + 1}`} className="h-24 w-24 rounded-md border border-surface-border bg-surface-subtle" />
            {multiple && index === 0 && images.length > 1 && (
              <span className="absolute bottom-1 left-1 rounded bg-brand-500 px-1.5 text-[10px] font-bold text-white">Ảnh chính</span>
            )}
            <div className="absolute right-1 top-1 flex gap-1">
              {multiple && index > 0 && (
                <button
                  type="button"
                  onClick={() => onChange(field.key, moveToFront(images, index))}
                  className="grid h-6 w-6 place-items-center rounded-full bg-white/90 text-ink shadow hover:text-brand-700"
                  aria-label={`Đặt ảnh ${index + 1} làm ảnh chính`}
                  title="Đặt làm ảnh chính"
                >
                  <Star size={13} aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onChange(field.key, removeAt(images, index))}
                className="grid h-6 w-6 place-items-center rounded-full bg-white/90 text-sale shadow hover:bg-white"
                aria-label={`Xóa ảnh ${index + 1}`}
                title="Xóa ảnh"
              >
                <X size={13} aria-hidden="true" />
              </button>
            </div>
          </div>
        ))}
        {canAdd && (
          <label
            htmlFor={inputId}
            className={`flex h-24 w-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed border-surface-border text-xs font-semibold text-ink-muted hover:border-brand-400 hover:text-brand-700 ${uploading ? 'pointer-events-none opacity-60' : ''}`}
          >
            <ImagePlus size={20} aria-hidden="true" />
            {uploading ? 'Đang tải...' : !multiple && images.length ? 'Đổi ảnh' : 'Thêm ảnh'}
          </label>
        )}
        <input id={inputId} type="file" accept={IMAGE_TYPES.join(',')} multiple={multiple} onChange={pick} disabled={uploading} className="sr-only" />
      </div>
      <p className="mt-1.5 text-xs text-ink-muted">
        {field.helpText ? `${field.helpText} ` : ''}JPG, PNG hoặc WebP, tối đa {MAX_IMAGE_MB}MB mỗi ảnh{multiple ? `, tối đa ${max} ảnh` : ''}.
      </p>
      {error && (
        <p role="alert" className="mt-1.5 text-xs font-semibold text-sale">
          {error}
        </p>
      )}
    </div>
  );
}
