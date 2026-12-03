# Fresh Fruit — Website Thương Mại Điện Tử Trái Cây Tươi

Nền tảng mua sắm trái cây tươi chạy thực tế trên MongoDB: React/Vite/Tailwind ở frontend, Express/Mongoose ở backend, JWT access + refresh token rotation, tồn kho và voucher được xử lý nguyên tử. Dự án phục vụ cả khu vực khách hàng mua sắm và khu vực Admin quản trị.

## Mục tiêu

Xây dựng một web thương mại điện tử hoàn chỉnh cho cửa hàng trái cây: từ duyệt sản phẩm, giỏ hàng, checkout, thanh toán đến quản lý đơn hàng, tồn kho, voucher và người dùng — mọi màn hình đọc dữ liệu thật từ MongoDB; dữ liệu mẫu (khách, đơn, đánh giá) chỉ được tạo bởi các script seed ở mục Cài đặt.

## Chức năng User

- Đăng ký, đăng nhập, đăng xuất; khôi phục mật khẩu; phiên lưu trong `sessionStorage` (đóng tab là hết phiên, tự logout sau 30 phút không thao tác).
- Duyệt danh mục, tìm kiếm, lọc giá/danh mục, sắp xếp, phân trang sản phẩm.
- Chi tiết sản phẩm: ảnh, giá, tồn kho, đánh giá, sản phẩm tương tự, yêu thích.
- Giỏ hàng đồng bộ server: thêm/sửa số lượng/xóa/tải lại đúng tồn kho.
- Checkout: chọn địa chỉ có sẵn hoặc thêm mới, áp dụng/gỡ voucher (kiểm tra hạn dùng, đơn tối thiểu, lượt sử dụng), ghi chú, idempotency key chống tạo đơn trùng.
- Thanh toán: **COD** (trả khi nhận hàng) và **mock online** (demo, tự xác nhận đơn). Nếu bước thanh toán mock bị gián đoạn (mất kết nối), đơn vẫn được tạo và trang chi tiết đơn có nút **Thanh toán lại**. Hủy đơn chưa thanh toán giữ trạng thái "chưa thanh toán", không ghi "thất bại".
- Đơn hàng: danh sách, chi tiết, tiến trình trạng thái, hủy đơn khi còn `pending`/`confirmed` và chưa thanh toán.
- Wishlist, đánh giá sản phẩm (chỉ sau khi nhận hàng, chờ admin duyệt), quản lý địa chỉ và hồ sơ.

## Chức năng Admin

- Dashboard: KPI doanh thu/đơn/khách hàng/sản phẩm đang bán, biểu đồ doanh thu 6 tháng, đơn theo trạng thái, cơ cấu thanh toán, top sản phẩm bán chạy, đánh giá mới nhất (duyệt nhanh), đơn gần đây, số đơn chờ xác nhận và sản phẩm sắp hết hàng — tất cả aggregate từ MongoDB.
- Sản phẩm & danh mục: tìm kiếm, lọc, phân trang, thêm/sửa/ẩn-hiện.
- Đơn hàng: tìm kiếm, lọc trạng thái/thanh toán, chuyển trạng thái theo quy tắc (`pending→confirmed→shipping→delivered`, hủy hoàn stock + voucher).
- Người dùng: tìm kiếm, lọc vai trò/trạng thái, khóa-mở khóa, đổi vai trò, đặt mật khẩu tạm cho khách quên mật khẩu (chưa có email); backend chặn tự hạ quyền và bảo vệ admin cuối cùng.
- Voucher: CRUD, bật/tắt, theo dõi `usedCount`; admin vẫn xem được voucher hết hạn/đã tắt.
- Đánh giá: kiểm duyệt, xóa; Tồn kho: xem, nhập/xuất (cộng/trừ, không ghi đè) và ngưỡng sắp hết hàng.

## Công nghệ

| Tầng | Công nghệ |
|---|---|
| Frontend | React 18, Vite, Tailwind CSS, React Router 7, Axios, Lucide React, Vitest, ESLint |
| Backend | Node.js, Express, Mongoose (MongoDB), JWT HS256 tự cài, scrypt hash mật khẩu, rate limit in-memory |
| Database | MongoDB (replica set) — 11 collections: users, auth_sessions, products, categories, carts, orders, payments, vouchers, wishlists, reviews, addresses |

Kiến trúc backend: `Route → Controller → Service → Model`, lỗi tập trung qua `asyncHandler` + `ApiError` + `errorHandler`. Tạo/hủy đơn và thanh toán chạy trong MongoDB transaction, nên MongoDB bắt buộc chạy dạng replica set ([ADR 0002](docs/adr/0002-bat-buoc-mongodb-replica-set.md)).

## Cấu trúc thư mục

```
├── be/
│   ├── src/modules/       # auth, users, products, categories, carts, orders,
│   │                      # payments, vouchers, wishlists, reviews, addresses,
│   │                      # admin — mỗi module route/controller/service/model
│   ├── src/middlewares/   # authMiddleware, errorHandler, notFound, rateLimit
│   ├── src/config/        # database connection
│   ├── src/docs/          # đặc tả OpenAPI phục vụ Swagger UI tại /api/docs
│   ├── seeds/             # seed cơ bản, dữ liệu demo, đơn lịch sử (idempotent) — xem seeds/README.md
│   ├── scripts/           # check-syntax, start-dev, migrate inventory, cập nhật ảnh sản phẩm
│   └── tests/             # node:test trên database *-test
├── fe/
│   └── src/{pages,components,services,contexts,hooks,routes,layouts,constants,utils}
├── scripts/e2e-browser.mjs # kiểm thử e2e trên Chrome headless (DB fresh-fruit-e2e-test)
├── docs/adr/              # quyết định kiến trúc (tồn kho, replica set)
├── GLOSSARY.md            # thuật ngữ nghiệp vụ
├── .github/workflows/ci.yml
└── .env.example           # biến môi trường backend (copy thành .env ở root)
```

## Yêu cầu môi trường

- Node.js 18+
- MongoDB 7+ chạy dạng **replica set** (một node là đủ), local hoặc URI riêng
- Không cần tài khoản dịch vụ ngoài — thanh toán online là mock nội bộ

## Cài đặt

```bash
npm install
npm --prefix fe install
npm --prefix be install
cp .env.example .env        # file .env đặt ở ROOT repo (backend tự đọc)
npm --prefix be run seed    # danh mục + sản phẩm + voucher mẫu + tài khoản admin/khách (idempotent)
npm run dev                 # chạy cả FE (:5173) và BE (:5001) song song
```

Dữ liệu demo (tùy chọn, để các màn hình có nội dung):

```bash
npm --prefix be run seed:demo      # ~20 khách, địa chỉ, giỏ, wishlist, đơn đủ trạng thái, đánh giá
npm --prefix be run seed:history   # ~50 đơn demo lùi ngày trong 6 tháng cho biểu đồ doanh thu (chạy sau seed:demo)
```

### MongoDB replica set

Backend từ chối khởi động nếu MongoDB là standalone. Bật replica set một node:

- **MongoDB cài như Windows service:** thêm vào `mongod.cfg` (cần quyền admin), rồi khởi động lại service `MongoDB`:
  ```yaml
  replication:
    replSetName: rs0
  ```
- **Docker:** `docker run -d --name mongo -p 27017:27017 mongo:8 --replSet rs0`

Sau đó khởi tạo một lần (mongosh):

```js
rs.initiate({ _id: "rs0", members: [{ _id: 0, host: "127.0.0.1:27017" }] })
```

Và dùng `MONGODB_URI=mongodb://127.0.0.1:27017/fresh-fruit?replicaSet=rs0`.

### Nâng cấp database cũ

Database tạo từ phiên bản trước còn collection `inventories`. Chạy một lần (sao lưu JSON vào `be/backups/` trước khi xóa):

```bash
npm --prefix be run migrate:inventory              # chạy thử, chỉ báo cáo
npm --prefix be run migrate:inventory -- --apply   # chuyển ngưỡng sang Product và xóa inventories
```

## Kiểm thử

```bash
npm --prefix be test        # backend: node:test (~110 test — auth, giỏ hàng, checkout, đơn, voucher, payment, admin, phân quyền, bảo mật HTTP)
npm --prefix be run check   # syntax check toàn bộ backend
npm --prefix fe test        # frontend: vitest (giỏ hàng, giảm giá, biểu đồ, lọc/phân trang, nhãn trạng thái)
npm --prefix fe run lint    # eslint
npm --prefix fe run build   # production build
```

### Kiểm thử e2e trên trình duyệt

`scripts/e2e-browser.mjs` điều khiển Chrome headless qua DevTools Protocol (không cần thêm thư viện) và đi qua 26 bước: khách đăng ký, đăng nhập, thêm vào giỏ, đặt hàng COD, bị chặn ở `/admin`; admin đăng nhập, xác nhận đơn, xem chi tiết đơn, tìm sản phẩm, mở các trang quản trị.

```bash
npm --prefix fe run build   # script dùng fe/dist qua vite preview (:4174)
npm run test:e2e
```

- Chạy trên database riêng **`fresh-fruit-e2e-test`** (cùng máy chủ MongoDB với `MONGODB_URI`): script xóa sạch database này, chạy `seed` + `seed:demo`, rồi tự bật API (:5001) và web (:4174). Database dev không bị đụng tới.
- Cần `MONGODB_URI` và `SEED_ADMIN_PASSWORD` trong `.env`, và Google Chrome/Chromium (tự tìm ở vị trí cài mặc định; nếu khác thì đặt `CHROME_PATH`).
- Tắt `npm run dev` trước khi chạy: script dừng lại nếu cổng 5001 đang có API.
- Ảnh chụp từng bước và `results.json` nằm trong `e2e-output/` (đổi bằng `E2E_OUTPUT`). Có bước lỗi thì exit code là 1.

## Thanh toán

- **COD**: đơn ở `pending`, admin chuyển `confirmed → shipping → delivered`; khi giao admin đánh dấu đã thanh toán (tự tạo/cập nhật bản ghi Payment).
- **Mock**: mô phỏng cổng online — `POST /api/payments` với `method: 'mock'` trả `paid` ngay và xác nhận đơn. **Không phải tích hợp cổng thật.**

## Tài khoản & phân quyền

- Khách hàng đăng nhập tại `/login`, đăng ký tại `/register` (chỉ tạo role `customer`).
- Admin đăng nhập tại `/admin-login` — cổng riêng; backend từ chối đăng nhập sai cổng.
- API `/api/admin/*` yêu cầu role `admin`; API giỏ hàng/đơn/payment/wishlist/review/address yêu cầu role `customer`.

## Quy ước

- Chữ hiển thị cho người dùng (giao diện, thông báo lỗi trả về từ API) bằng tiếng Việt; thuật ngữ theo [`GLOSSARY.md`](GLOSSARY.md).
- Màn hình chỉ hiển thị dữ liệu thật từ API, không viết cứng số liệu hay nội dung giả.
- Test backend chỉ chạy trên database có hậu tố `-test` (`be/tests/helpers/db.js`), không bao giờ đụng database dev.
- Quyết định kiến trúc ghi ở `docs/adr/`: [tồn kho chỉ nằm ở Product](docs/adr/0001-ton-kho-chi-nam-o-product.md), [bắt buộc replica set](docs/adr/0002-bat-buoc-mongodb-replica-set.md).

## Tài liệu liên quan

- **API:** Swagger UI tại `http://localhost:5001/api/docs` (đặc tả ở `be/src/docs/openapi.js`).
- **Schema:** các model Mongoose trong `be/src/modules/*/*.model.js`.
- **Dữ liệu mẫu:** [`be/seeds/README.md`](be/seeds/README.md).
