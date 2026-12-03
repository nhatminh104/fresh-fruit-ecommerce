# Fresh Fruit – API Documentation

Base URL: `http://localhost:5001/api` (cấu hình qua `VITE_API_URL` ở frontend).

**Swagger UI:** `http://localhost:5001/api/docs` (mở `http://localhost:5001/` cũng được chuyển tới đó; spec JSON ở `/api/docs.json`). Bật mặc định, tắt khi `NODE_ENV=production` trừ khi đặt `API_DOCS=true`. Spec nằm ở `be/src/docs/openapi.js`; test `be/tests/api-docs.test.js` bảo đảm mọi path trong spec là route có thật.

## Quy ước response

- Thành công: `{ "success": true, "data": ... }`
- Lỗi: `{ "success": false, "message": "..." }` kèm HTTP status phù hợp (400/401/403/404/409/429/500).
- Xác thực: header `Authorization: Bearer <accessToken>` cho các API cần đăng nhập.
- Admin: bắt buộc user có `role = 'admin'`.

## Auth — `/api/auth`

| Method | Path | Mô tả |
|---|---|---|
| POST | `/register` | Đăng ký (fullName, email, password, phone?). Trả về user + accessToken + refreshToken. |
| POST | `/login` | Đăng nhập (email, password). |
| POST | `/refresh` | Đổi refresh token (rotation, token cũ bị vô hiệu). Body: `{ refreshToken }`. |
| POST | `/logout` | Thu hồi session. Body: `{ refreshToken }` (idempotent). |
| POST | `/forgot-password` | Gửi reset token (dev: trả `resetToken` trong response). |
| POST | `/reset-password` | Đặt lại mật khẩu `{ token, password, confirmPassword? }`, thu hồi mọi session. |
| GET | `/me` | Thông tin user hiện tại. |

Auth endpoints có rate limit 40 req / 15 phút / IP.

## Users & Addresses

- `GET /api/users/me`, `PATCH /api/users/me` — hồ sơ (fullName, phone).
- `GET|POST /api/addresses`, `PATCH|DELETE /api/addresses/:id` — sổ địa chỉ. PATCH hỗ trợ cập nhật một phần; `isDefault` chỉ được set boolean.

## Catalog

- `GET /api/products?search=&category=&minPrice=&maxPrice=&sort=newest|price_asc|price_desc|popular&featured=true&page=&limit=` → `{ items, pagination }`. Mỗi sản phẩm (cả ở chi tiết) kèm `rating: { average, count }` tính từ đánh giá đã duyệt; chưa có đánh giá thì `average: null`.
- `GET /api/products/:idOrSlug`.
- `GET /api/categories`.

## Cart — `/api/carts` (auth)

- `GET /` — giỏ hàng (items đã populate product).
- `POST /items` `{ product, quantity }`.
- `PATCH /items` `{ product, quantity }`.
- `DELETE /items/:productId`, `DELETE /` (xóa toàn bộ).

## Orders — `/api/orders` (auth)

- `GET /` — đơn của user. `GET /:id` — chi tiết (kiểm tra ownership).
- `POST /` — **Checkout**: tạo đơn từ **toàn bộ giỏ hàng trên server** rồi xóa giỏ (trong một transaction). Body: `{ addressId, paymentMethod: 'cod'|'mock', voucherCode?, note?, idempotencyKey? }`. `addressId` phải thuộc sổ địa chỉ của chính khách hàng; đơn lưu bản chụp địa chỉ. Giỏ rỗng → 400. `idempotencyKey` (8–120 ký tự) chống tạo đơn trùng. Giá/tổng tiền do server tính; tồn kho trừ nguyên tử.
- `POST /:id/cancel` — khách hủy đơn **chưa thanh toán** ở `pending`/`confirmed`, hoàn stock + voucher đúng một lần. Đơn đã thanh toán chỉ admin hủy (→ `refunded`). Thua tranh chấp trạng thái → 409.

Rate limit tạo đơn: 30 req / 15 phút / user-IP.

## Payments — `/api/payments` (auth)

- `POST /` `{ orderId, method: 'cod'|'mock', amount? }` — `mock` mô phỏng thanh toán online (tự động `paid` + order → `confirmed`); `cod` tạo payment `pending`. Một payment / order (unique index). `amount` nếu gửi phải khớp `order.totalAmount`.

## Vouchers — `/api/vouchers`

- `GET /` — voucher **đang dùng được** (public): đang bật, trong thời hạn, còn lượt.
- `POST /quote` (customer) `{ code }` → `{ voucher, subtotal, discountAmount, shippingFee, totalAmount }` cho giỏ hiện tại, cùng luật với tạo đơn (tiền giảm làm tròn về đồng). Mã sai / hết hạn / chưa đủ đơn tối thiểu → 400.

## Wishlists — `/api/wishlists` (auth)

- `GET /`, `POST /items { product }`, `DELETE /items/:productId`.

## Reviews — `/api/reviews`

- `GET /product/:productId` — review đã duyệt.
- `GET /latest?limit=6` — review đã duyệt mới nhất (kèm user.fullName, product.name/images), dùng cho trang chủ.
- `GET /mine` (auth) — review của tôi.
- `POST /` (auth) `{ product, rating 1-5, comment?, order? }` — chỉ cho đơn `delivered` chứa sản phẩm; mỗi user 1 review / sản phẩm; mặc định chờ duyệt.

## Admin — `/api/admin/*` (admin)

| Resource | Endpoints |
|---|---|
| `/dashboard` | GET — users, products, orders, revenue, ordersByStatus, monthlyRevenue (6 tháng), topProducts (5), lowStockCount, recentOrders (5) |
| `/products` | GET, POST (nhận `stock`, `lowStockAt` ban đầu); `/products/:id` GET, PATCH (không nhận `stock` → 400), DELETE (archive = isActive:false). Field tùy chọn gửi `null`/`""` để xóa. |
| `/categories` | GET, POST; `/categories/:id` GET, PATCH, DELETE |
| `/orders` | GET, `/orders/:id` GET; `/orders/:id` PATCH `{status}` — chuyển trạng thái theo `Order.allowedTransitions`, có điều kiện trên trạng thái hiện tại (409 nếu vừa đổi) |
| `/users` | GET, `/users/:id` GET; `/users/:id` PATCH `{fullName, phone, role, status}` — admin không thể tự đổi `role`/`status` của chính mình (400) |
| `/reviews` | GET; `/reviews/:id` PATCH `{isApproved: true\|false}`, DELETE |
| `/vouchers` | GET, POST; `/vouchers/:id` GET, PATCH, DELETE |
| `/inventory` | GET — `[{ product, quantity (= Product.stock), lowStockAt }]`; `/inventory/:productId` PATCH `{adjustment, lowStockAt?}` — cộng/trừ tồn kho (xuất quá số tồn → 409) |

## Trạng thái đơn hàng

`pending → confirmed → shipping → delivered`, hoặc `pending|confirmed → cancelled`. `delivered` + COD tự động `paymentStatus = paid`.
