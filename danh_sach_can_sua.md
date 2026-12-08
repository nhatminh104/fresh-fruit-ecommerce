# Danh Sách Yêu Cầu Chỉnh Sửa & Nâng Cấp Hệ Thống

Tài liệu này tổng hợp các lỗi cần khắc phục (Bug fixes) và các tính năng cần điều chỉnh/bổ sung (Enhancements) cho cả phía **Khách hàng (Client)** và **Quản trị viên (Admin)**.

---

## 1. Form Thêm địa chỉ (Client)
* **Hiện trạng:** Các trường `Tỉnh/Thành phố`, `Quận/Huyện`, `Phường/Xã` hiện đang là ô nhập liệu văn bản (text input) tự do.
* **Yêu cầu thay đổi:**
  * [ ] Chuyển đổi 3 trường này thành dạng **Dropdown (Select box)** liên kết phụ thuộc (cascading dropdown) theo dữ liệu hành chính Việt Nam.
  * [ ] **Luồng hoạt động:**
    1. Người dùng chọn `Tỉnh/Thành phố`.
    2. Hệ thống tự động tải danh sách `Quận/Huyện` tương ứng (nếu có).
    3. Người dùng chọn `Quận/Huyện` -> Hệ thống tự động tải danh sách `Phường/Xã` tương ứng (nếu có).

---

## 2. Luồng trạng thái đơn hàng (Client & Admin)
* **Hiện trạng:** Khi đơn hàng ở trạng thái `Đang giao`, Admin vẫn có nút thao tác xác nhận `Đã giao`. Điều này không hợp lý về mặt nghiệp vụ vì Admin không thể tự xác nhận khách đã nhận hàng hay chưa.
* **Yêu cầu thay đổi:**
  * [ ] **Phía Admin:**
    * Sau khi Admin bấm xác nhận giao hàng, đơn hàng chuyển sang trạng thái `Đang giao`.
    * Ở trạng thái `Đang giao`, **ẩn/xóa bỏ toàn bộ các nút thao tác** của Admin (Admin chỉ ở trạng thái chờ phản hồi từ khách hàng).
  * [ ] **Phía Khách hàng:**
    * Khi đơn hàng ở trạng thái `Đang giao`, hiển thị 2 nút thao tác cho khách hàng: **`Đã nhận hàng`** và **`Trả hàng`** (nếu không mong muốn/từ chối nhận).
  * [ ] **Đồng bộ trạng thái:**
    * Khách hàng bấm **`Đã nhận hàng`** $\rightarrow$ Đơn hàng tự động chuyển sang trạng thái **`Đã giao`** (hoàn thành) trên cả trang Khách hàng và Admin.
    * Khách hàng bấm **`Trả hàng`** $\rightarrow$ Đơn hàng tự động chuyển sang trạng thái **`Đã hủy`** trên cả trang Khách hàng và Admin.

---

## 3. Lỗi giao diện Đăng ký tài khoản (Bug Fix - Client)
* **Hiện trạng:** Tại trang Đăng ký tài khoản, biểu tượng con mắt (ẩn/hiện mật khẩu) không hoạt động khi click vào.
* **Yêu cầu thay đổi:**
  * [ ] Sửa lỗi sự kiện (event handler) cho icon con mắt để người dùng có thể bật/tắt chế độ hiển thị mật khẩu khi đang nhập liệu.

---

## 4. Tính năng Đánh giá sản phẩm (Client & Admin)
* **Hiện trạng:** Khách hàng chưa thể đánh giá sản phẩm sau khi mua. Phía Admin đang hiển thị các dữ liệu đánh giá bị gán cứng (hardcode).
* **Yêu cầu thay đổi:**
  * [ ] **Loại bỏ dữ liệu cứng (hardcode)** trên trang quản lý đánh giá của Admin, kết nối với dữ liệu thực từ Database.
  * [ ] **Phía Khách hàng:**
    * Bổ sung chức năng cho phép khách hàng viết đánh giá sản phẩm đối với các đơn hàng đã hoàn tất (`Đã giao`), cũng như xem xét bổ sung trường hợp đánh giá cho đơn `Đã trả hàng` / `Đã hủy`.
    * **Cơ chế đăng tải:** Đánh giá của khách hàng sau khi gửi sẽ **hiển thị trực tiếp ngay lập tức** (không cần qua bước Admin duyệt).
  * [ ] **Phía Admin:**
    * Cung cấp quyền quản trị để Admin có thể **Ẩn** hoặc **Xóa** các bình luận/đánh giá không hợp lý hoặc vi phạm tiêu chuẩn.

---

## 5. Bảo mật & Phân quyền Quản lý người dùng (Admin)
* **Hiện trạng:** Admin có thể tùy ý đổi vai trò (role) của khách hàng thành Admin (gây rủi ro bảo mật) và có thể thấy/thao tác khóa lên chính tài khoản của mình.
* **Yêu cầu thay đổi:**
  * [ ] **Bỏ chức năng đổi vai trò:** Không cho phép Admin đổi vai trò của tài khoản Khách hàng lên thành Admin tại trang Quản lý người dùng.
  * [ ] **Giới hạn thao tác:** Chỉ giữ lại các quyền quản lý cơ bản đối với tài khoản khách hàng tiêu cực/vi phạm: **`Khóa`**, **`Mở khóa`**, và **`Xóa tài khoản`**.
  * [ ] **Ẩn tài khoản hiện tại:** Lọc bỏ (không hiển thị) dòng thông tin của chính tài khoản Admin đang đăng nhập trong danh sách này để tránh trường hợp tự khóa/xóa chính mình.

---

## 6. Tính năng Liên hệ & Hỗ trợ (Client & Admin)
* **Hiện trạng:**
  * Phía Khách hàng: Dù đã đăng nhập nhưng form liên hệ vẫn bắt nhập lại `Tên` và `Email`.
  * Phía Admin: Chưa có giao diện tiếp nhận và phản hồi các tin nhắn liên hệ từ khách hàng.
* **Yêu cầu thay đổi:**
  * [ ] **Phía Khách hàng:**
    * Loại bỏ 2 ô nhập `Tên` và `Email` trên form liên hệ (hệ thống tự động lấy thông tin này từ phiên đăng nhập/tài khoản hiện tại của khách hàng).
    * Form chỉ cần giữ lại 2 trường: **`Chủ đề`** và **`Nội dung`**.
  * [ ] **Phía Admin:**
    * Xây dựng khu vực để Admin xem danh sách yêu cầu liên hệ và gửi phản hồi giải đáp cho khách hàng.
    * *Gợi ý bố cục:* Có thể gộp chung khu vực quản lý Liên hệ này thành một tab/mục nằm cùng trang với **Quản lý Đánh giá** của Admin cho gọn gàng.