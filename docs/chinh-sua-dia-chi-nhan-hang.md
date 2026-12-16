# Thiết kế chức năng Chỉnh sửa địa chỉ nhận hàng cho Đơn hàng

## 1. Phân tích cấu trúc & luồng hiện tại của dự án

### Kiến trúc tổng thể
- **Backend (`be/`)**: Node.js + Express + Mongoose (MongoDB replica set), tổ chức theo mô hình `Route → Controller → Service → Model`.
  - Lỗi tập trung qua `asyncHandler` + `ApiError` + `errorHandler`.
  - Luật nghiệp vụ dùng chung đặt tại `be/src/config/businessRules.js` (và đồng bộ sang `fe/src/constants/businessRules.js`, được kiểm tra bằng `fe/src/constants/businessRules.test.js`).
  - Địa giới hành chính 2 cấp (Tỉnh/Thành phố → Phường/Xã) theo `be/src/data/vnAdministrativeUnits.js` và `fe/src/data/vnAdministrativeUnits.json`.
  - Tài liệu API (Swagger UI) khai báo tại `be/src/docs/openapi.js`.
- **Frontend (`fe/`)**: React 18 + Vite + Tailwind CSS + Axios + Lucide React.
  - Quản lý sổ địa chỉ đã có sẵn CRUD tại `fe/src/pages/user/AccountAddresses.jsx` và `fe/src/services/addressService.js`.
  - Chi tiết đơn hàng tại `fe/src/pages/user/OrderDetailPage.jsx` hiển thị `order.shippingAddress` (bản chụp từ sổ địa chỉ lúc Checkout), bổ sung chức năng chỉnh sửa địa chỉ nhận hàng sau khi đã đặt đơn.

### Luồng trạng thái đơn hàng
`pending` (Chờ xác nhận) → `confirmed` (Đã xác nhận) → `shipping` (Đang giao) → `delivered` (Đã giao) hoặc `cancelled` (Đã hủy).

## 2. Quy tắc nghiệp vụ cho chức năng Chỉnh sửa địa chỉ nhận hàng

1. **Điều kiện được phép chỉnh sửa**:
   - Chỉ **chủ sở hữu đơn hàng** (Khách hàng đã tạo đơn) mới được phép chỉnh sửa.
   - Chỉ được chỉnh sửa khi đơn hàng ở trạng thái **trước khi giao**: `pending` (Chờ xác nhận) hoặc `confirmed` (Đã xác nhận) — định nghĩa qua hằng số dùng chung `EDITABLE_SHIPPING_ADDRESS_STATUSES = ['pending', 'confirmed']`.
   - Khi đơn đã chuyển sang `shipping`, `delivered` hoặc `cancelled` thì không cho phép chỉnh sửa (trả về lỗi `400`).
   - Do phí giao hàng của hệ thống tính theo giá trị tạm tính (`subtotal >= 500000` miễn phí, ngược lại `30000`), việc đổi địa chỉ không làm thay đổi phí giao hàng hay tổng tiền đơn hàng.

2. **Dữ liệu đầu vào & xác thực (Validation)**:
   - Hỗ trợ 2 cách cập nhật linh hoạt qua endpoint `PATCH /api/orders/:id/shipping-address`:
     - **Cách 1 (từ Sổ địa chỉ)**: Gửi `{ addressId }` — backend lấy bản chụp địa chỉ từ collection `addresses` thuộc chính user đó.
     - **Cách 2 (nhập/sửa trực tiếp)**: Gửi `{ recipientName, phone, province, ward, streetAddress }` — dùng chung bộ kiểm tra của `address.validator.js` (họ tên/địa chỉ >= 2 ký tự, SĐT khớp `/^[0-9+\-\s]{8,15}$/`, Tỉnh/Thành phố và Phường/Xã hợp lệ theo địa giới 2 cấp; xóa bỏ `district` cũ nếu cập nhật).

3. **Giao diện người dùng (`OrderDetailPage.jsx`)**:
   - Tại khung **Địa chỉ giao hàng**, nếu `EDITABLE_SHIPPING_ADDRESS_STATUSES.includes(order.status)` thì hiển thị nút **Chỉnh sửa**.
   - Bấm **Chỉnh sửa** mở `<Modal>` chứa:
     - Tùy chọn **Chọn nhanh từ sổ địa chỉ** (nếu khách có địa chỉ đã lưu) để điền nhanh vào form.
     - Component dùng chung `<AddressFormFields />` để chỉnh sửa `recipientName`, `phone`, `province`, `ward`, `streetAddress` (hiển thị địa giới cũ `previous` nếu đơn cũ từng lưu `district`).
   - Lưu thành công gọi `PATCH /api/orders/:id/shipping-address`, cập nhật ngay state `order` và hiển thị toast thông báo.
