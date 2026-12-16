# Fresh Fruit

Cửa hàng trái cây tươi bán trực tuyến: **Khách hàng** đặt mua **Sản phẩm**, **Admin** vận hành catalog, **Tồn kho** và **Đơn hàng**.

## Người dùng

**Khách hàng** (Customer):
Người dùng mua hàng; là người duy nhất có **Giỏ hàng**, **Đơn hàng**, **Sổ địa chỉ**, **Wishlist** và viết **Đánh giá**.
_Avoid_: user (khi ý là người mua), buyer, client

**Admin**:
Người vận hành cửa hàng, đăng nhập qua cổng riêng; không mua hàng. Chỉ quản lý tài khoản **Khách hàng** (Khóa, Mở khóa, Xóa, đặt **Mật khẩu tạm**); không sửa hồ sơ khách, không đổi được vai trò, không thao tác trên tài khoản Admin.
_Avoid_: quản lý, staff

**Mật khẩu tạm** (Temporary password):
Mật khẩu **Admin** đặt thay cho **Khách hàng** quên mật khẩu (cửa hàng chưa gửi email); mật khẩu cũ và mọi phiên đăng nhập của khách hết hiệu lực.

**Khóa tài khoản** (Account lock):
**Admin** chặn tạm một **Khách hàng**: khách bị đăng xuất khỏi mọi thiết bị và chỉ còn quyền như **Khách vãng lai** cho tới khi được Mở khóa.

**Xóa tài khoản** (Account deletion):
**Admin** xóa mềm tài khoản **Khách hàng** vi phạm: không đăng nhập được, biến khỏi danh sách, email vẫn bị giữ; **Đơn hàng** của khách vẫn còn để đối soát, **Đánh giá** vẫn hiện công khai (Admin ẩn riêng nếu vi phạm).

**Khách vãng lai** (Guest):
Người xem cửa hàng chưa đăng nhập (hoặc tài khoản bị khóa); xem được catalog và voucher công khai nhưng không nhận mã voucher, không có **Giỏ hàng**/**Wishlist**.
_Avoid_: khách lạ, anonymous

## Catalog & tồn kho

**Sản phẩm** (Product):
Một mặt hàng trái cây được bán theo một **đơn vị tính** (kg, hộp, trái…), thuộc một **Danh mục**. **Admin** ẩn để ngừng bán; chỉ xóa hẳn được khi chưa có **Đơn hàng** và **Đánh giá** nào (xóa thì gỡ khỏi **Giỏ hàng**, **Wishlist**).

**Danh mục** (Category):
Nhóm phân loại **Sản phẩm**. Ẩn danh mục là ngừng bán mọi **Sản phẩm** trong đó; không gán được sản phẩm vào danh mục đã ẩn. Chỉ xóa hẳn được danh mục không còn **Sản phẩm** nào.

**Tồn kho** (Stock):
Số lượng còn bán được của một **Sản phẩm**; chỉ có một nguồn duy nhất, gắn với chính **Sản phẩm**. Giảm khi **Đơn hàng** được tạo, tăng lại khi **Hủy đơn**.
_Avoid_: inventory quantity (như một con số riêng)

**Giá gốc** (Original price):
Giá niêm yết trước khi giảm của một **Sản phẩm**; chỉ có ý nghĩa khi cao hơn giá bán hiện tại.

**Đang giảm giá** (On sale):
Trạng thái của **Sản phẩm** có giá bán thấp hơn **Giá gốc**, hiển thị bằng phần trăm giảm. Áp cho mọi **Khách hàng**, không cần mã; khác **Giảm giá voucher**.
_Avoid_: khuyến mãi, sale (khi không nói rõ loại giảm)

**Ngưỡng sắp hết hàng** (Low-stock threshold):
Mức **Tồn kho** mà dưới đó **Admin** được cảnh báo nhập thêm.

**Điều chỉnh tồn kho** (Stock adjustment):
Thay đổi **Tồn kho** do **Admin** thực hiện, luôn là một lượng cộng hoặc trừ (nhập/xuất), không ghi đè con số.

## Mua hàng

**Giỏ hàng** (Cart):
Danh sách **Sản phẩm** và số lượng một **Khách hàng** định mua; chính là nội dung của **Đơn hàng** khi **Checkout**. Mỗi sản phẩm một dòng, số lượng không quá **Tồn kho** và không quá 50.

**Checkout**:
Hành động biến toàn bộ **Giỏ hàng** thành một **Đơn hàng**, kèm **Địa chỉ giao hàng**, phương thức thanh toán và tùy chọn **Voucher**.
Giao diện hiển thị là "Thanh toán".
_Avoid_: thanh toán (trong tài liệu và code; dành cho **Thanh toán**)

**Sổ địa chỉ** (Address book):
Các địa chỉ đã lưu của một **Khách hàng**, có một địa chỉ mặc định. Địa chỉ theo địa giới 2 cấp: Tỉnh/Thành phố → Phường/Xã chọn từ danh mục hành chính (không còn Quận/Huyện; địa chỉ lưu trước đó có thể còn).

**Địa chỉ giao hàng** (Shipping address):
Bản chụp một địa chỉ trong **Sổ địa chỉ** tại thời điểm **Checkout**; không đổi theo sổ sau đó.

**Voucher**:
Mã giảm giá theo phần trăm (có thể đặt mức giảm tối đa) hoặc số tiền cố định, có thời hạn, giá trị đơn tối thiểu (voucher cố định: không nhỏ hơn mức giảm), tổng lượt dùng giới hạn chung và tùy chọn số lần mỗi **Khách hàng** được dùng (đếm theo đơn chưa hủy; bỏ trống là không giới hạn theo khách). Voucher công khai hiện ở trang Voucher nhưng chỉ người đã đăng nhập mới thấy mã; voucher riêng không hiện công khai. **Admin** tắt để ngừng áp dụng; chỉ xóa hẳn được voucher chưa gắn với **Đơn hàng** nào.
_Avoid_: coupon, mã khuyến mãi

**Giảm giá voucher** (Voucher discount):
Số tiền **Voucher** trừ vào tạm tính của **Đơn hàng** khi **Checkout**; không làm đổi giá bán của **Sản phẩm**.
_Avoid_: giảm giá (đứng một mình)

**Phí giao hàng** (Shipping fee):
Phí cố định cho mỗi **Đơn hàng**, được miễn khi tạm tính đạt ngưỡng.

## Đơn hàng & thanh toán

**Đơn hàng** (Order):
Cam kết mua của một **Khách hàng**, chụp lại giá, sản phẩm và **Địa chỉ giao hàng** tại lúc **Checkout**.
_Avoid_: purchase, transaction

**Trạng thái đơn** (Order status):
Tiến trình xử lý **Đơn hàng**: `chờ xác nhận (pending) → đã xác nhận (confirmed) → đang giao (shipping) → đã giao (delivered)`, hoặc `đã hủy (cancelled)`. **Admin** xác nhận và giao; đơn `đang giao` chỉ **Khách hàng** chuyển tiếp: **Đã nhận hàng** (→ `đã giao`) hoặc **Trả hàng** (→ `đã hủy`); khách im lặng 7 ngày thì đơn tự **Đã nhận hàng**.
_Avoid_: processing, shipped, completed

**Đã nhận hàng** (Receipt confirmation):
**Khách hàng** xác nhận đã nhận đơn `đang giao` (hoặc tự động sau 7 ngày `đang giao` không phản hồi), đơn chuyển `đã giao`; đơn **COD** được ghi nhận đã thanh toán lúc này.

**Trả hàng** (Return):
**Khách hàng** từ chối nhận đơn `đang giao`: đơn chuyển `đã hủy` như **Hủy đơn** (hoàn **Tồn kho**, lượt **Voucher**, hoàn tiền nếu đã thanh toán) và được ghi nhận là đã trả hàng.

**Hủy đơn** (Cancellation):
Kết thúc **Đơn hàng** trước khi giao (đơn `đang giao` chỉ kết thúc bằng **Trả hàng**), hoàn lại **Tồn kho** và lượt **Voucher** đúng một lần. **Khách hàng** chỉ hủy được đơn chưa **Thanh toán** ở `pending`/`confirmed`; đơn đã thanh toán chỉ **Admin** hủy. Đơn **Thanh toán mock** chưa trả tiền sau 30 phút tự hủy.

**Thanh toán** (Payment):
Việc trả tiền cho một **Đơn hàng**; mỗi đơn có tối đa một bản ghi thanh toán.

**COD**:
Phương thức trả tiền mặt khi nhận hàng; được ghi nhận đã thanh toán khi đơn chuyển `đã giao`.

**Thanh toán mock** (Mock payment):
Phương thức online giả lập để demo, thành công ngay và xác nhận đơn; không phải giao dịch tiền thật. Chỉ trả được khi đơn còn `chờ xác nhận` và chưa quá 30 phút (quá hạn thì đơn bị hủy ngay khi khách bấm trả); **Admin** không xác nhận/giao đơn mock chưa thanh toán.
Giao diện hiển thị là "Thanh toán online".
_Avoid_: thanh toán online (trong tài liệu và code), VNPay, MoMo

**Doanh thu** (Revenue):
Tổng tiền các **Đơn hàng** đã thanh toán và chưa hủy, tính vào ngày đơn được thanh toán (đơn **COD**: lúc **Đã nhận hàng**; **Thanh toán mock**: lúc trả tiền).
_Avoid_: doanh số (dành cho tiền hàng trước **Giảm giá voucher**)

**Trạng thái thanh toán** (Payment status):
`chưa thanh toán (pending)`, `đã thanh toán (paid)`, `thất bại (failed)`, `đã hoàn tiền (refunded)`. **Hủy đơn** chưa thanh toán không đổi trạng thái này (vẫn là chưa thanh toán); hủy đơn đã thanh toán chuyển sang đã hoàn tiền.

## Sau mua

**Đánh giá** (Review):
Nhận xét và số sao của một **Khách hàng** cho **Sản phẩm** trong **Đơn hàng** `đã giao` hoặc đã **Trả hàng** (kể cả sản phẩm đã ngừng bán; đơn hủy trước khi giao thì không); mỗi khách một đánh giá mỗi sản phẩm. Hiển thị công khai ngay khi gửi; **Admin** ẩn hoặc xóa đánh giá vi phạm.

**Liên hệ** (Contact request):
Yêu cầu hỗ trợ **Khách hàng** đã đăng nhập gửi từ trang Liên hệ, chỉ gồm chủ đề và nội dung (tên, email lấy từ tài khoản). **Admin** trả lời ngay trên yêu cầu; khách xem phản hồi ở trang Liên hệ.

**Wishlist**:
Danh sách **Sản phẩm** yêu thích của một **Khách hàng**; chỉ hiện và chỉ nhận sản phẩm đang bán.
_Avoid_: favorites, yêu thích (như tên tính năng riêng)
