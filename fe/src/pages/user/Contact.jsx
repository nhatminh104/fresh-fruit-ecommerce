import { useState } from 'react';
import { Clock, HelpCircle, Mail, MapPin, Package, Phone, RotateCcw, Send } from 'lucide-react';
import InfoLayout from '../../layouts/InfoLayout';
import Button from '../../components/common/Button';
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from '../../constants/contact';

// Thông tin liên hệ: cùng dữ liệu với Header / Footer.
const contacts = [
  { icon: Phone, label: 'Hotline', value: '1900 2025', href: 'tel:19002025' },
  { icon: Mail, label: 'Email hỗ trợ', value: SUPPORT_EMAIL, href: SUPPORT_MAILTO },
  { icon: MapPin, label: 'Địa chỉ', value: 'Số 1 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh' },
  { icon: Clock, label: 'Giờ hỗ trợ', value: '8:00 – 21:00 mỗi ngày' }
];

const topics = [
  {
    icon: Package,
    title: 'Theo dõi đơn hàng',
    text: 'Đăng nhập và vào mục Đơn hàng để xem trạng thái mới nhất của đơn. Nếu cần hỗ trợ thêm, gửi mã đơn hàng kèm mô tả vấn đề.'
  },
  {
    icon: RotateCcw,
    title: 'Đổi trả sản phẩm',
    text: 'Liên hệ trong 24 giờ sau khi nhận hàng nếu sản phẩm hư hỏng hoặc không đúng đơn. Xem chi tiết tại Chính sách đổi trả.'
  },
  {
    icon: HelpCircle,
    title: 'Câu hỏi chung',
    text: 'Các câu hỏi về thanh toán, voucher, tài khoản được tổng hợp tại trang Câu hỏi thường gặp.'
  },
  {
    icon: Clock,
    title: 'Thời gian phản hồi',
    text: 'Chúng tôi phản hồi email hỗ trợ trong giờ hành chính. Đơn hàng có vấn đề sẽ được ưu tiên xử lý.'
  }
];

const fieldClass =
  'w-full rounded-md border border-surface-border bg-white px-3.5 py-2.5 text-sm text-ink outline-none transition-colors placeholder:text-ink-light focus:border-brand-500 focus:ring-2 focus:ring-brand-100';
const labelClass = 'mb-1.5 block text-xs font-bold text-ink';

export default function Contact() {
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [sent, setSent] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    const subject = encodeURIComponent(`[Fresh] ${form.subject || 'Liên hệ hỗ trợ'}`);
    const body = encodeURIComponent(`Họ tên: ${form.name}\nEmail: ${form.email}\n\n${form.message}`);
    window.location.href = `${SUPPORT_MAILTO}?subject=${subject}&body=${body}`;
    setSent(true);
  };

  return (
    <InfoLayout title="Liên hệ">
      <h2 className="font-display text-xl font-bold text-ink">Fresh luôn sẵn sàng hỗ trợ</h2>
      <p className="mt-2 text-sm leading-relaxed text-ink-muted">
        Có thắc mắc về đơn hàng, sản phẩm hay tài khoản? Gửi email cho chúng tôi — đội ngũ Fresh sẽ phản hồi sớm nhất
        có thể.
      </p>

      <div className="mt-6 grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        <ul className="space-y-3">
          {contacts.map(({ icon: Icon, label, value, href }) => (
            <li key={label} className="flex items-start gap-3 rounded-md border border-surface-border p-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-brand-50 text-brand-600">
                <Icon size={18} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">{label}</p>
                {href ? (
                  <a href={href} className="break-words text-sm font-bold text-ink hover:text-brand-600">
                    {value}
                  </a>
                ) : (
                  <p className="text-sm font-bold text-ink">{value}</p>
                )}
              </div>
            </li>
          ))}
        </ul>

        <form onSubmit={handleSubmit} className="rounded-md border border-surface-border bg-surface-subtle p-5">
          <h2 className="font-display text-lg font-bold text-ink">Gửi tin nhắn</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="contact-name">Họ tên</label>
              <input
                id="contact-name"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className={fieldClass}
                placeholder="Nguyễn Văn A"
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="contact-email">Email</label>
              <input
                id="contact-email"
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className={fieldClass}
                placeholder="ban@example.com"
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="contact-subject">Chủ đề</label>
              <input
                id="contact-subject"
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                className={fieldClass}
                placeholder="VD: Hỏi về đơn hàng FF-123"
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="contact-message">Nội dung</label>
              <textarea
                id="contact-message"
                required
                rows={5}
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                className={fieldClass}
                placeholder="Mô tả vấn đề hoặc câu hỏi của bạn..."
              />
            </div>
          </div>
          <div className="mt-4 flex flex-col items-start gap-2">
            <Button type="submit" icon={Send}>
              {sent ? 'Đã mở email — vui lòng gửi' : 'Gửi qua email'}
            </Button>
            <p className="text-xs text-ink-muted">Form sẽ mở ứng dụng email của bạn với nội dung đã soạn sẵn.</p>
          </div>
        </form>
      </div>

      <h2 className="mt-8 font-display text-xl font-bold text-ink">Hỗ trợ nhanh</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {topics.map(({ icon: Icon, title, text }) => (
          <div key={title} className="flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-brand-50 text-brand-600">
              <Icon size={16} aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-ink">{title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-ink-muted">{text}</p>
            </div>
          </div>
        ))}
      </div>
    </InfoLayout>
  );
}
