import { CircleCheck, CircleX } from 'lucide-react';
import InfoLayout from '../../layouts/InfoLayout';
import { SUPPORT_EMAIL } from '../../constants/contact';

const conditions = [
  'Sản phẩm bị dập nát, hư hỏng hoặc không đúng mô tả so với đơn hàng.',
  'Sản phẩm không đúng loại hoặc sai số lượng so với đơn đã đặt.',
  'Liên hệ hỗ trợ trong vòng 24 giờ kể từ khi nhận hàng.'
];

const steps = [
  { title: 'Liên hệ', text: `Gửi email ${SUPPORT_EMAIL} hoặc liên hệ qua trang Liên hệ, đính kèm mã đơn hàng và ảnh/video minh họa vấn đề.` },
  { title: 'Xác nhận', text: 'Fresh kiểm tra thông tin đơn hàng và bằng chứng, sau đó xác nhận đủ điều kiện đổi trả.' },
  { title: 'Đổi / hoàn', text: 'Tùy tình trạng sản phẩm, Fresh sẽ gửi sản phẩm thay thế hoặc hoàn tiền vào phương thức thanh toán ban đầu.' }
];

const notApplicable =
  'Sản phẩm đã qua sử dụng, hết hạn hoặc lỗi do bảo quản không đúng cách của khách hàng không thuộc diện đổi trả.';

export default function ReturnPolicy() {
  return (
    <InfoLayout title="Chính sách đổi trả">
      <p className="text-sm leading-relaxed text-ink-muted">
        Fresh cam kết mang đến trái cây chất lượng. Nếu sản phẩm có vấn đề, chúng tôi hỗ trợ đổi trả nhanh chóng và
        minh bạch.
      </p>

      <h2 className="mt-8 font-display text-xl font-bold text-ink">Điều kiện đổi trả</h2>
      <ul className="mt-3 space-y-2.5">
        {conditions.map((c) => (
          <li key={c} className="flex items-start gap-2.5 text-sm leading-relaxed text-ink-muted">
            <CircleCheck size={18} className="mt-0.5 shrink-0 text-brand-600" aria-hidden="true" />
            <span>{c}</span>
          </li>
        ))}
      </ul>

      <h2 className="mt-8 font-display text-xl font-bold text-ink">Quy trình đổi trả</h2>
      <ol className="mt-4 space-y-4">
        {steps.map((step, i) => (
          <li key={step.title} className="flex gap-3">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-500 text-xs font-bold text-white">
              {i + 1}
            </span>
            <div>
              <h3 className="text-sm font-bold text-ink">{step.title}</h3>
              <p className="mt-0.5 text-sm leading-relaxed text-ink-muted">{step.text}</p>
            </div>
          </li>
        ))}
      </ol>

      <h2 className="mt-8 font-display text-xl font-bold text-ink">Không áp dụng</h2>
      <div className="mt-3 flex items-start gap-2.5 rounded-md border border-sale/20 bg-sale/5 p-4 text-sm leading-relaxed text-ink-muted">
        <CircleX size={18} className="mt-0.5 shrink-0 text-sale" aria-hidden="true" />
        <span>{notApplicable}</span>
      </div>

      <p className="mt-8 border-t border-surface-border pt-4 text-xs text-ink-light">
        * Quy trình trên là chính sách minh họa của website demo Fresh Fruit.
      </p>
    </InfoLayout>
  );
}
