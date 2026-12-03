import { Clock, MapPin, PackageCheck, Truck } from 'lucide-react';
import InfoLayout from '../../layouts/InfoLayout';
import { FREE_SHIPPING_MIN, SHIPPING_FEE_TEXT } from '../../constants/shipping';

const sections = [
  {
    title: 'Phạm vi giao hàng',
    text: 'Fresh giao hàng đến các tỉnh thành trên toàn quốc. Địa chỉ giao hàng được xác nhận và lưu trong tài khoản của bạn để thuận tiện cho các lần đặt sau.'
  },
  {
    title: 'Phí vận chuyển',
    text: `Đơn hàng từ ${FREE_SHIPPING_MIN} được miễn phí giao hàng. Đơn dưới ${FREE_SHIPPING_MIN} áp dụng phí giao hàng tiêu chuẩn ${SHIPPING_FEE_TEXT}. Phí ship được hiển thị rõ ràng ở bước thanh toán trước khi bạn xác nhận đơn.`
  },
  {
    title: 'Đóng gói & bảo quản',
    text: 'Trái cây được phân loại theo độ chín, lót chống sốc trong thùng và bảo quản lạnh (khi cần) trước khi bàn giao đơn vị vận chuyển để giữ độ tươi tối đa.'
  },
  {
    title: 'Theo dõi đơn hàng',
    text: 'Sau khi đặt hàng, bạn có thể theo dõi trạng thái trong mục Đơn hàng: Chờ xác nhận → Đã xác nhận → Đang giao → Đã giao. Mỗi thay đổi trạng thái đều được cập nhật trên hệ thống.'
  },
  {
    title: 'Thời gian giao dự kiến',
    text: 'Thời gian giao phụ thuộc khu vực và đơn vị vận chuyển. Đơn nội thành thường được xử lý nhanh hơn đơn liên tỉnh. Fresh sẽ cố gắng giao đúng hẹn và thông báo khi có thay đổi.'
  },
  {
    title: 'Lưu ý khi nhận hàng',
    text: 'Vui lòng kiểm tra sản phẩm ngay khi nhận. Nếu có dấu hiệu hư hỏng hoặc sai đơn, hãy từ chối nhận hoặc liên hệ trong 24 giờ để được hỗ trợ đổi trả theo chính sách.'
  }
];

const steps = [
  { icon: PackageCheck, title: 'Đóng gói', text: 'Kiểm tra đơn, đóng thùng chống sốc và bàn giao vận chuyển.' },
  { icon: Truck, title: 'Vận chuyển', text: 'Đơn vị vận chuyển giao hàng theo địa chỉ đã xác nhận.' },
  { icon: MapPin, title: 'Giao tận nơi', text: 'Nhận hàng, kiểm tra sản phẩm và thanh toán nếu chọn COD.' },
  { icon: Clock, title: 'Hỗ trợ sau bán', text: 'Liên hệ trong 24h nếu sản phẩm có vấn đề để được đổi trả.' }
];

export default function ShippingPolicy() {
  return (
    <InfoLayout title="Chính sách giao hàng">
      <p className="text-sm leading-relaxed text-ink-muted">
        Cam kết giao trái cây tươi đến tay bạn an toàn, đúng hẹn và minh bạch về phí vận chuyển.
      </p>

      <div className="mt-5 rounded-md border border-brand-100 bg-brand-50 p-4">
        <p className="flex items-start gap-2 text-sm text-ink">
          <Truck size={18} className="mt-0.5 shrink-0 text-brand-600" aria-hidden="true" />
          <span>
            <strong>Miễn phí giao hàng</strong> cho đơn từ {FREE_SHIPPING_MIN}. Đơn dưới mức này áp dụng phí tiêu chuẩn {SHIPPING_FEE_TEXT}.
          </span>
        </p>
      </div>

      <ol className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {steps.map(({ icon: Icon, title, text }, i) => (
          <li key={title} className="rounded-md border border-surface-border p-4">
            <div className="flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-md bg-brand-50 text-brand-600">
                <Icon size={18} aria-hidden="true" />
              </span>
              <span className="text-xs font-bold text-brand-700">Bước {i + 1}</span>
            </div>
            <h3 className="mt-3 text-sm font-bold text-ink">{title}</h3>
            <p className="mt-1 text-xs leading-relaxed text-ink-muted">{text}</p>
          </li>
        ))}
      </ol>

      {sections.map((s) => (
        <section key={s.title}>
          <h2 className="mt-8 font-display text-xl font-bold text-ink">{s.title}</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">{s.text}</p>
        </section>
      ))}

      <p className="mt-8 border-t border-surface-border pt-4 text-xs text-ink-light">
        * Chính sách áp dụng cho website demo Fresh Fruit; thông tin phí ship khớp với cấu hình hệ thống hiện tại.
      </p>
    </InfoLayout>
  );
}
