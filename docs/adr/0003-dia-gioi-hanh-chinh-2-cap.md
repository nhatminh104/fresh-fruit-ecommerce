# Địa chỉ theo địa giới hành chính 2 cấp, danh mục đóng gói sẵn

Form địa chỉ trước đây cho gõ tự do Tỉnh/Quận/Phường. Từ 01/07/2025 Việt Nam bỏ cấp Quận/Huyện (còn 34 tỉnh/thành và 3.321 phường/xã), nên chúng tôi chuyển sang chọn Tỉnh/Thành phố rồi Phường/Xã từ danh mục 2 cấp, và backend từ chối tỉnh/phường không có trong danh mục hoặc phường không thuộc tỉnh. Danh mục (~65KB, nguồn provinces.open-api.vn v2) được đóng gói sẵn ở `be/src/data/vnAdministrativeUnits.json` với bản sao ở `fe/src/data/` (test so khớp), thay vì gọi API ngoài lúc chạy, để form không phụ thuộc một dịch vụ bên thứ ba.

## Consequences

- `district` không còn nhận khi tạo/sửa địa chỉ; địa chỉ lưu trước đó vẫn giữ Quận/Huyện, vẫn đặt hàng được (bản chụp Địa chỉ giao hàng giữ nguyên) cho tới khi khách chọn lại tỉnh/phường thì Quận/Huyện bị bỏ.
- Khi nhà nước đổi đơn vị hành chính lần nữa phải cập nhật cả hai file JSON.
