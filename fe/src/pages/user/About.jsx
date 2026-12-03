import { Link } from 'react-router-dom';
import { ArrowRight, Leaf, PackageCheck, ShieldCheck, Truck } from 'lucide-react';
import InfoLayout from '../../layouts/InfoLayout';

const values = [
  {
    icon: Leaf,
    title: 'Tươi từ nguồn',
    text: 'Trái cây được tuyển chọn từ các vùng trồng uy tín, ưu tiên hàng theo mùa và hái đúng độ chín.'
  },
  {
    icon: PackageCheck,
    title: 'Đóng gói cẩn thận',
    text: 'Sản phẩm được phân loại, lót chống sốc và bảo quản lạnh trước khi bàn giao đơn vị vận chuyển.'
  },
  {
    icon: Truck,
    title: 'Giao nhanh toàn quốc',
    text: 'Hỗ trợ giao hàng đến các tỉnh thành trên cả nước với minh bạch phí ship và theo dõi đơn hàng.'
  },
  {
    icon: ShieldCheck,
    title: 'Minh bạch rõ ràng',
    text: 'Giá cả, phí vận chuyển và giảm giá đều được tính và hiển thị chính xác từ hệ thống trước khi đặt hàng.'
  }
];

const steps = [
  { title: 'Tuyển chọn', text: 'Kiểm tra chất lượng, độ tươi và nguồn gốc từng lô hàng trước khi nhập kho.' },
  { title: 'Bảo quản', text: 'Trái cây nhạy cảm được bảo quản lạnh, phân loại theo độ chín để giao đúng thời điểm.' },
  { title: 'Đóng gói', text: 'Đóng thùng chống sốc, dán thông tin đơn hàng và sắp xếp theo tuyến giao.' },
  { title: 'Giao tận nơi', text: 'Đơn vị vận chuyển giao đến địa chỉ khách hàng, kèm hỗ trợ đổi trả khi cần.' }
];

const h2 = 'mt-8 font-display text-xl font-bold text-ink';
const p = 'text-sm leading-relaxed text-ink-muted';

export default function About() {
  return (
    <InfoLayout title="Về chúng tôi">
      <p className="font-script text-2xl text-brand-600">Về Fresh</p>
      <h2 className="mt-1 font-display text-2xl font-bold text-ink sm:text-3xl">Trái cây tươi, từ vườn đến bàn ăn</h2>
      <p className={`mt-3 ${p}`}>
        Fresh là cửa hàng trái cây trực tuyến với mục tiêu đơn giản: mang những loại trái cây tươi ngon,
        đúng mùa và rõ nguồn gốc đến gần hơn với gia đình Việt. Chúng tôi tin rằng một bữa ăn ngon bắt
        đầu từ nguyên liệu tươi — và việc mua sắm trái cây không nên phức tạp.
      </p>

      <h2 className={h2}>Giá trị của chúng tôi</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {values.map(({ icon: Icon, title, text }) => (
          <div key={title} className="flex gap-3 rounded-md border border-surface-border p-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-brand-50 text-brand-600">
              <Icon size={20} aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-ink">{title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-ink-muted">{text}</p>
            </div>
          </div>
        ))}
      </div>

      <h2 className={h2}>Quy trình của Fresh</h2>
      <p className={`mt-2 ${p}`}>Từ lúc hái đến lúc giao — mỗi bước đều có kiểm soát.</p>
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

      <div className="mt-8 flex flex-col items-start gap-4 rounded-md border border-brand-100 bg-brand-50 p-5 sm:flex-row sm:items-center">
        <div className="flex-1">
          <h2 className="font-display text-lg font-bold text-ink">Trải nghiệm mua sắm minh bạch</h2>
          <p className={`mt-1 ${p}`}>
            Mọi giá bán, phí ship và mã giảm giá đều do hệ thống tính toán — bạn luôn biết chính xác mình
            sẽ thanh toán bao nhiêu trước khi xác nhận đơn.
          </p>
        </div>
        <Link to="/products" className="btn-primary shrink-0">
          <span>Khám phá sản phẩm</span>
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>

      <p className="mt-6 text-xs text-ink-light">* Nội dung giới thiệu mang tính minh họa cho website demo Fresh Fruit.</p>
    </InfoLayout>
  );
}
