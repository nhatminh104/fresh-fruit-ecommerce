import { Check } from 'lucide-react';
import { AUTH_PERKS } from '../../constants/authPanel';

// Danh sách lợi ích chữ trắng trên ảnh của trang đăng nhập/đăng ký.
export default function AuthPerks({ className = '' }) {
  return (
    <ul className={`text-sm ${className}`}>
      {AUTH_PERKS.map((text) => (
        <li key={text} className="flex items-center gap-2">
          <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white/20">
            <Check size={13} aria-hidden="true" />
          </span>
          {text}
        </li>
      ))}
    </ul>
  );
}
