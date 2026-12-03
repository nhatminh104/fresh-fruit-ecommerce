# Tồn kho chỉ nằm ở Product, bỏ collection Inventory

Trước đây tồn kho được lưu ở cả `Product.stock` và collection `inventories` (`Inventory.quantity`), hai nơi cập nhật không đồng bộ nên dashboard và màn hình Tồn kho có thể báo khác nhau. Chúng tôi giữ `Product.stock` là nguồn duy nhất, chuyển ngưỡng sắp hết hàng (`lowStockAt`) sang Product và bỏ hẳn collection Inventory cùng endpoint `/api/inventory`; màn hình "Tồn kho" của admin vẫn còn nhưng đọc/ghi thẳng Product.

## Consequences

- Admin điều chỉnh tồn kho bằng lượng cộng/trừ (`$inc` có điều kiện không âm), không ghi đè con số tuyệt đối, để không đè lên phần đơn hàng vừa trừ.
- Cần một bước migration chuyển `lowStockAt` từ Inventory sang Product rồi xóa collection.
