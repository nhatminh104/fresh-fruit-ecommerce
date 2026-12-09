import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export default function Input({
  label,
  error,
  helperText,
  icon: Icon,
  className = '',
  id,
  required,
  type = 'text',
  ...props
}) {
  const inputId = id || (label ? `input-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);
  // Ô mật khẩu có nút con mắt để ẩn/hiện nội dung đang nhập (nút gốc của trình duyệt bị tắt trong index.css).
  const isPassword = type === 'password';
  const [revealed, setRevealed] = useState(false);

  return (
    <div className={`w-full text-left ${className}`}>
      {label && (
        <label
          htmlFor={inputId}
          className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-ink-muted"
        >
          {label} {required && <span className="text-red-500">*</span>}
        </label>
      )}
      <div className="relative flex items-center">
        {Icon && (
          <span className="pointer-events-none absolute left-3.5 text-ink-light">
            <Icon size={18} aria-hidden="true" />
          </span>
        )}
        <input
          id={inputId}
          required={required}
          type={isPassword && revealed ? 'text' : type}
          className={`w-full rounded-md border bg-white px-4 py-2.5 text-sm text-ink outline-none transition-all duration-200 placeholder:text-ink-light ${
            Icon ? 'pl-10' : ''
          } ${isPassword ? 'pr-11' : ''} ${
            error
              ? 'border-red-400 bg-red-50/20 focus:border-red-500 focus:ring-2 focus:ring-red-100'
              : 'border-surface-border hover:border-brand-300 focus:border-brand-400 focus:ring-2 focus:ring-brand-100'
          }`}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setRevealed((value) => !value)}
            // Giữ focus ở ô đang nhập khi bấm nút.
            onMouseDown={(event) => event.preventDefault()}
            className="absolute right-1.5 grid h-8 w-8 place-items-center rounded-md text-ink-light transition-colors hover:bg-surface-subtle hover:text-ink"
            aria-label={revealed ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            aria-pressed={revealed}
            aria-controls={inputId}
          >
            {revealed ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
          </button>
        )}
      </div>
      {error && <p className="mt-1 text-xs font-semibold text-red-600">{error}</p>}
      {!error && helperText && <p className="mt-1 text-xs text-ink-muted">{helperText}</p>}
    </div>
  );
}
