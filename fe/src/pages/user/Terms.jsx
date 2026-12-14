import InfoLayout from '../../layouts/InfoLayout';

const sections = [
  {
    title: '1. Giới thiệu dịch vụ',
    text: 'Fresh là nền tảng thương mại điện tử bán trái cây trực tuyến. Khi sử dụng dịch vụ, bạn đồng ý với các điều khoản dưới đây. Nếu không đồng ý, vui lòng ngừng sử dụng dịch vụ.'
  },
  {
    title: '2. Tài khoản người dùng',
    text: 'Bạn chịu trách nhiệm cung cấp thông tin đăng ký chính xác và bảo mật thông tin đăng nhập. Mỗi tài khoản chỉ dùng cho một người. Fresh có quyền khóa tài khoản nếu phát hiện hành vi gian lận hoặc vi phạm điều khoản.'
  },
  {
    title: '3. Đặt hàng & thanh toán',
    text: 'Đơn hàng được xác nhận khi hệ thống tiếp nhận yêu cầu hợp lệ và trừ tồn kho thành công. Giá và tổng tiền do hệ thống tính toán — thông tin giá do người dùng nhập không được chấp nhận. Fresh hỗ trợ COD và thanh toán online mô phỏng.'
  },
  {
    title: '4. Tồn kho & hủy đơn',
    text: 'Tồn kho được quản lý theo thời gian thực. Khách hàng tự hủy được đơn chưa thanh toán ở trạng thái chờ xác nhận hoặc đã xác nhận; đơn đã thanh toán do cửa hàng hủy và hoàn tiền. Đơn đang giao chỉ kết thúc bằng Đã nhận hàng hoặc Trả hàng. Khi hủy hoặc trả hàng, tồn kho và lượt dùng voucher được hoàn lại tự động.'
  },
  {
    title: '5. Voucher & khuyến mãi',
    text: 'Mỗi mã voucher có điều kiện sử dụng, thời hạn và giới hạn lượt dùng riêng. Fresh có quyền điều chỉnh hoặc thu hồi chương trình khuyến mãi. Lạm dụng voucher (tạo đơn ảo, hoàn tiền trái phép) có thể dẫn đến khóa tài khoản.'
  },
  {
    title: '6. Sở hữu trí tuệ',
    text: 'Toàn bộ nội dung trên Fresh — hình ảnh, mô tả sản phẩm, giao diện, mã nguồn — thuộc quyền sở hữu của Fresh hoặc đối tác cấp phép. Không sao chép, phân phối lại khi chưa được phép.'
  },
  {
    title: '7. Giới hạn trách nhiệm',
    text: 'Fresh nỗ lực đảm bảo thông tin sản phẩm chính xác nhưng không chịu trách nhiệm cho sai lệch do yếu tố khách quan (giá thị trường, tình trạng mùa vụ). Trường hợp bất khả kháng (thiên tai, dịch bệnh), Fresh sẽ thông báo và thỏa thuận phương án xử lý với khách hàng.'
  },
  {
    title: '8. Thay đổi điều khoản',
    text: 'Điều khoản có thể được cập nhật. Phiên bản mới nhất luôn hiển thị tại trang này. Việc tiếp tục sử dụng dịch vụ sau khi cập nhật đồng nghĩa với chấp nhận điều khoản mới.'
  }
];

const anchor = (i) => `dieu-${i + 1}`;

export default function Terms() {
  return (
    <InfoLayout title="Điều khoản dịch vụ">
      <p className="text-sm leading-relaxed text-ink-muted">Vui lòng đọc kỹ các điều khoản trước khi sử dụng dịch vụ Fresh.</p>

      <nav aria-label="Mục lục điều khoản" className="mt-5 rounded-md border border-brand-100 bg-brand-50 p-4">
        <p className="text-xs font-bold uppercase tracking-wide text-brand-700">Mục lục</p>
        <ol className="mt-2 grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
          {sections.map((s, i) => (
            <li key={s.title}>
              <a href={`#${anchor(i)}`} className="text-sm text-ink hover:text-brand-700 hover:underline">
                {s.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      {sections.map((s, i) => (
        <section key={s.title} id={anchor(i)} className="scroll-mt-40">
          <h2 className="mt-8 font-display text-xl font-bold text-ink">{s.title}</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">{s.text}</p>
        </section>
      ))}

      <p className="mt-8 border-t border-surface-border pt-4 text-xs text-ink-light">
        * Điều khoản áp dụng cho website demo Fresh Fruit — đồ án tốt nghiệp.
      </p>
    </InfoLayout>
  );
}
