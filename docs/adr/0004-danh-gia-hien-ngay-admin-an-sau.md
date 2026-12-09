# Đánh giá hiển thị ngay, Admin ẩn sau thay vì duyệt trước

Trước đây Đánh giá chỉ công khai sau khi Admin duyệt (`isApproved`), nên khách gửi xong không thấy đánh giá của mình và Admin phải duyệt từng cái. Chúng tôi chuyển sang kiểm duyệt sau: đánh giá hiển thị ngay khi gửi, Admin ẩn (`isHidden`) hoặc xóa đánh giá vi phạm. Đánh giá vốn chỉ đến từ khách đã nhận hàng hoặc đã trả hàng (mỗi khách một đánh giá mỗi sản phẩm), nên rủi ro spam thấp hơn lợi ích phản hồi tức thì.

## Consequences

- Đánh giá cũ được chuyển một lần lúc server khởi động (`migrateLegacyApproval`): chưa duyệt → ẩn, đã duyệt → hiện, bỏ trường `isApproved`. Đánh giá Admin từng cố ý không duyệt vẫn không tự công khai.
- Điểm sao của Sản phẩm chỉ tính đánh giá đang hiển thị.
- Nội dung vi phạm có thể hiện công khai trong khoảng thời gian trước khi Admin ẩn.
