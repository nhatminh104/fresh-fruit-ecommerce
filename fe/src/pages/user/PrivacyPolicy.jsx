import { Cookie, Database, Lock, Mail, RefreshCw, Share2, ShieldCheck, UserCheck } from 'lucide-react';
import InfoLayout from '../../layouts/InfoLayout';
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from '../../constants/contact';

const sections = [
  {
    icon: Database,
    title: '1. Thông tin chúng tôi thu thập',
    text: 'Khi bạn tạo tài khoản hoặc đặt hàng, Fresh có thể thu thập: họ tên, email, số điện thoại, địa chỉ giao hàng, lịch sử đơn hàng và đánh giá sản phẩm. Một số thông tin kỹ thuật như địa chỉ IP và thiết bị được ghi nhận để bảo mật và vận hành dịch vụ.'
  },
  {
    icon: ShieldCheck,
    title: '2. Mục đích sử dụng',
    text: 'Thông tin được sử dụng để: xử lý và giao đơn hàng, xác thực tài khoản, gửi thông báo trạng thái đơn, hỗ trợ khách hàng, cải thiện trải nghiệm mua sắm và bảo vệ hệ thống khỏi gian lận.'
  },
  {
    icon: Lock,
    title: '3. Bảo mật thông tin',
    text: 'Mật khẩu được mã hóa bằng cơ chế hash một chiều và không bao giờ lưu dưới dạng văn bản thuần. Token truy cập có thời hạn ngắn và có thể thu hồi. Chúng tôi áp dụng các biện pháp kỹ thuật hợp lý để bảo vệ dữ liệu.'
  },
  {
    icon: Share2,
    title: '4. Chia sẻ thông tin',
    text: 'Fresh không bán thông tin cá nhân của bạn. Thông tin chỉ được chia sẻ với đơn vị vận chuyển (để giao hàng), cổng thanh toán (khi có) và khi pháp luật yêu cầu.'
  },
  {
    icon: UserCheck,
    title: '5. Quyền của bạn',
    text: `Bạn có thể xem, cập nhật thông tin cá nhân và địa chỉ trong mục Tài khoản. Bạn cũng có thể yêu cầu xóa tài khoản hoặc dữ liệu liên quan bằng cách liên hệ ${SUPPORT_EMAIL}.`
  },
  {
    icon: Cookie,
    title: '6. Cookie & lưu trữ cục bộ',
    text: 'Fresh sử dụng token đăng nhập và giỏ hàng lưu trong trình duyệt để duy trì phiên làm việc. Không sử dụng cookie theo dõi quảng cáo của bên thứ ba.'
  },
  {
    icon: RefreshCw,
    title: '7. Thay đổi chính sách',
    text: 'Chính sách bảo mật có thể được cập nhật khi dịch vụ thay đổi. Phiên bản mới nhất luôn được đăng tại trang này.'
  }
];

export default function PrivacyPolicy() {
  return (
    <InfoLayout title="Chính sách bảo mật">
      <div className="rounded-md border border-brand-100 bg-brand-50 p-4">
        <p className="flex items-start gap-2 text-sm leading-relaxed text-ink">
          <ShieldCheck size={18} className="mt-0.5 shrink-0 text-brand-600" aria-hidden="true" />
          <span>
            Fresh cam kết bảo vệ thông tin cá nhân của bạn và chỉ sử dụng dữ liệu trong phạm vi cần thiết để cung cấp
            dịch vụ.
          </span>
        </p>
      </div>

      {sections.map(({ icon: Icon, title, text }) => (
        <section key={title}>
          <h2 className="mt-8 flex items-center gap-2.5 font-display text-xl font-bold text-ink">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-brand-50 text-brand-600">
              <Icon size={16} aria-hidden="true" />
            </span>
            {title}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">{text}</p>
        </section>
      ))}

      <section>
        <h2 className="mt-8 flex items-center gap-2.5 font-display text-xl font-bold text-ink">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-brand-50 text-brand-600">
            <Mail size={16} aria-hidden="true" />
          </span>
          8. Liên hệ
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
          Mọi câu hỏi về quyền riêng tư vui lòng gửi về{' '}
          <a href={SUPPORT_MAILTO} className="font-bold text-brand-700 hover:underline">
            {SUPPORT_EMAIL}
          </a>
          .
        </p>
      </section>

      <p className="mt-8 border-t border-surface-border pt-4 text-xs text-ink-light">
        * Chính sách này áp dụng cho website demo Fresh Fruit.
      </p>
    </InfoLayout>
  );
}
