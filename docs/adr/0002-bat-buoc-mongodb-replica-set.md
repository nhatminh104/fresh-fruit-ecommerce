# Bắt buộc MongoDB replica set để có transaction

Tạo đơn, hủy đơn và thanh toán phải cập nhật Order, tồn kho, voucher và Payment cùng lúc; trên MongoDB standalone không có transaction nên code từng phải tự bù trừ thủ công, và nhánh transaction chưa bao giờ được chạy ở dev hay CI. Chúng tôi yêu cầu MongoDB chạy dạng replica set (dev local dùng replica set một node `rs0`, CI cũng vậy) để mọi môi trường đều chạy đúng một đường code có transaction.

## Considered Options

- Giữ standalone + bù trừ thủ công: hai đường code, đường transaction không được test.
- `mongodb-memory-server` chỉ cho test: test có transaction nhưng app dev vẫn chạy standalone, không kiểm chứng được với database thật.
