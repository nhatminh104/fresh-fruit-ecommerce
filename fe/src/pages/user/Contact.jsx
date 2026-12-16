import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Clock, HelpCircle, LogIn, Mail, MapPin, Package, Phone, RotateCcw, Send } from 'lucide-react';
import InfoLayout from '../../layouts/InfoLayout';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../contexts/ToastContext';
import { createContact, getMyContacts } from '../../services/contactService';
import { getErrorMessage } from '../../utils/errorMessage';
import { formatDateTime } from '../../utils/formatDate';
import { HOTLINE, HOTLINE_TEL, SUPPORT_EMAIL, SUPPORT_MAILTO } from '../../constants/contact';

// Thông tin liên hệ: cùng dữ liệu với Header / Footer.
const CONTACT_INFO = [
  { icon: Phone, label: 'Hotline', value: HOTLINE, href: HOTLINE_TEL },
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
    text: 'Chúng tôi phản hồi yêu cầu hỗ trợ trong giờ hành chính. Đơn hàng có vấn đề sẽ được ưu tiên xử lý.'
  }
];

const fieldClass =
  'w-full rounded-md border border-surface-border bg-white px-3.5 py-2.5 text-sm text-ink outline-none transition-colors placeholder:text-ink-light focus:border-brand-500 focus:ring-2 focus:ring-brand-100';
const labelClass = 'mb-1.5 block text-xs font-bold text-ink';
const emptyForm = { subject: '', message: '' };

// Form gửi yêu cầu: chỉ Chủ đề + Nội dung; tên và email lấy từ tài khoản đang đăng nhập.
function ContactForm({ user, onSent }) {
  const toast = useToast();
  const [form, setForm] = useState(emptyForm);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!form.subject.trim() || !form.message.trim()) {
      setError('Vui lòng nhập chủ đề và nội dung.');
      return;
    }
    setSending(true);
    setError('');
    try {
      await createContact({ subject: form.subject.trim(), message: form.message.trim() });
      setForm(emptyForm);
      toast.success('Đã gửi yêu cầu. Cửa hàng sẽ phản hồi tại trang này.');
      onSent();
    } catch (sendError) {
      setError(getErrorMessage(sendError, 'Không thể gửi yêu cầu, vui lòng thử lại.'));
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="rounded-md border border-surface-border bg-surface-subtle p-5">
      <h2 className="font-display text-lg font-bold text-ink">Gửi tin nhắn</h2>
      <p className="mt-1 text-xs text-ink-muted">
        Gửi với tài khoản <span className="font-semibold text-ink">{user.fullName}</span> ({user.email})
      </p>
      {error && <ErrorMessage className="mt-4" message={error} />}
      <div className="mt-4 grid gap-4">
        <div>
          <label className={labelClass} htmlFor="contact-subject">Chủ đề *</label>
          <input
            id="contact-subject"
            required
            maxLength={200}
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
            className={fieldClass}
            placeholder="VD: Hỏi về đơn hàng FF-123"
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="contact-message">Nội dung *</label>
          <textarea
            id="contact-message"
            required
            rows={5}
            maxLength={2000}
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
            className={fieldClass}
            placeholder="Mô tả vấn đề hoặc câu hỏi của bạn..."
          />
        </div>
      </div>
      <Button type="submit" icon={Send} className="mt-4" loading={sending} disabled={sending}>
        Gửi yêu cầu
      </Button>
    </form>
  );
}

function MyContacts({ items }) {
  if (!items.length) return null;
  return (
    <section className="mt-8">
      <h2 className="font-display text-xl font-bold text-ink">Yêu cầu của bạn</h2>
      <ul className="mt-4 space-y-3">
        {items.map((item) => (
          <li key={item._id} className="rounded-md border border-surface-border p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className="font-semibold text-ink">{item.subject}</p>
              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  item.repliedAt ? 'bg-brand-50 text-brand-700' : 'bg-amber-50 text-amber-700'
                }`}
              >
                {item.repliedAt ? 'Đã phản hồi' : 'Đang chờ phản hồi'}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-ink-light">Gửi lúc {formatDateTime(item.createdAt)}</p>
            <p className="mt-2 whitespace-pre-wrap text-sm text-ink-muted">{item.message}</p>
            {item.reply && (
              <div className="mt-3 rounded-md border-l-4 border-brand-400 bg-brand-50/60 px-3 py-2">
                <p className="text-xs font-bold text-brand-700">
                  Fresh phản hồi{item.repliedAt ? ` · ${formatDateTime(item.repliedAt)}` : ''}
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-ink">{item.reply}</p>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function Contact() {
  const { user, isCustomer } = useAuth();
  const location = useLocation();
  const [contacts, setContacts] = useState([]);

  const loadContacts = useCallback(() => {
    getMyContacts()
      .then(({ data }) => setContacts(data.data || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (isCustomer) loadContacts();
  }, [isCustomer, loadContacts]);

  return (
    <InfoLayout title="Liên hệ">
      <h2 className="font-display text-xl font-bold text-ink">Fresh luôn sẵn sàng hỗ trợ</h2>
      <p className="mt-2 text-sm leading-relaxed text-ink-muted">
        Có thắc mắc về đơn hàng, sản phẩm hay tài khoản? Gửi yêu cầu cho chúng tôi — đội ngũ Fresh sẽ phản hồi sớm nhất
        có thể ngay tại trang này.
      </p>

      <div className="mt-6 grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        <ul className="space-y-3">
          {CONTACT_INFO.map(({ icon: Icon, label, value, href }) => (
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

        {isCustomer ? (
          <ContactForm user={user} onSent={loadContacts} />
        ) : (
          <div className="flex flex-col items-start justify-center gap-3 rounded-md border border-surface-border bg-surface-subtle p-5">
            <h2 className="font-display text-lg font-bold text-ink">Gửi tin nhắn</h2>
            {user ? (
              <p className="text-sm text-ink-muted">Tài khoản quản trị không gửi yêu cầu liên hệ. Xem yêu cầu của khách tại trang quản trị.</p>
            ) : (
              <>
                <p className="text-sm text-ink-muted">
                  Đăng nhập để gửi yêu cầu hỗ trợ và nhận phản hồi của cửa hàng ngay trong tài khoản. Bạn cũng có thể gọi
                  hotline hoặc gửi email.
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <Link to="/login" state={{ from: location }}>
                    <Button icon={LogIn}>Đăng nhập để gửi</Button>
                  </Link>
                  {/* Khách vãng lai vẫn liên hệ được qua ứng dụng email như trước. */}
                  <a href={SUPPORT_MAILTO} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700">
                    <Mail size={15} aria-hidden="true" /> Gửi email cho cửa hàng
                  </a>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {isCustomer && <MyContacts items={contacts} />}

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
