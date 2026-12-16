# Fresh Fruit — Website Thương Mại Điện Tử Trái Cây Tươi

Nền tảng mua sắm trái cây tươi chạy thực tế trên MongoDB: React/Vite/Tailwind ở frontend, Express/Mongoose ở backend, JWT access + refresh token rotation, tồn kho và voucher được xử lý nguyên tử. Dự án phục vụ cả khu vực khách hàng mua sắm và khu vực Admin quản trị.

## Mục tiêu

Xây dựng một web thương mại điện tử hoàn chỉnh cho cửa hàng trái cây: từ duyệt sản phẩm, giỏ hàng, checkout, thanh toán đến quản lý đơn hàng, tồn kho, voucher và người dùng — mọi màn hình đọc dữ liệu thật từ MongoDB. Repo không kèm dữ liệu mẫu: danh mục, sản phẩm, ảnh và voucher do admin nhập trong trang quản trị.

## Chức năng User

- Đăng ký, đăng nhập, đăng xuất; khôi phục mật khẩu; phiên lưu trong `sessionStorage` (đóng tab là hết phiên, tự logout sau 30 phút không thao tác).
- Duyệt danh mục, tìm kiếm, lọc giá/danh mục, sắp xếp, phân trang sản phẩm.
- Chi tiết sản phẩm: ảnh, giá, tồn kho, đánh giá, sản phẩm tương tự, yêu thích.
- Giỏ hàng đồng bộ server: thêm/sửa số lượng/xóa/tải lại đúng tồn kho; tối đa 50 mỗi sản phẩm trong một đơn; dòng có sản phẩm ngừng bán (kể cả do danh mục bị ẩn) được đánh dấu và chặn thanh toán.
- Checkout: chọn địa chỉ có sẵn hoặc thêm mới (chọn Tỉnh/Thành phố → Phường/Xã theo địa giới 2 cấp từ 07/2025), áp dụng/gỡ voucher (kiểm tra hạn dùng, đơn tối thiểu, lượt sử dụng chung và số lần mỗi khách nếu voucher có đặt), ghi chú, idempotency key chống tạo đơn trùng.
- Voucher: trang voucher hiện ưu đãi công khai; chỉ người đã đăng nhập mới thấy mã (khách vãng lai có nút "Đăng nhập để lấy mã"), mã đã dùng hết số lần cho phép không còn hiện.
- Thanh toán: **COD** (trả khi nhận hàng) và **mock online** (demo, tự xác nhận đơn; chỉ trả được khi đơn còn chờ xác nhận, quá 30 phút chưa trả thì đơn tự hủy và hoàn kho, trả lượt voucher). Nếu bước thanh toán mock bị gián đoạn (mất kết nối), đơn vẫn được tạo và trang chi tiết đơn có nút **Thanh toán lại**. Hủy đơn chưa thanh toán giữ trạng thái "chưa thanh toán", không ghi "thất bại".
- Đơn hàng: danh sách, chi tiết, tiến trình trạng thái, hủy đơn khi còn `pending`/`confirmed` và chưa thanh toán; đơn đang giao có nút **Đã nhận hàng** (→ đã giao) và **Trả hàng** (→ đã hủy, hoàn kho/voucher/tiền).
- Wishlist, đánh giá sản phẩm (sau khi nhận hàng hoặc trả hàng, hiển thị ngay), quản lý địa chỉ và hồ sơ.
- Liên hệ: khách đã đăng nhập gửi yêu cầu (chủ đề + nội dung) và xem phản hồi của cửa hàng ngay trên trang Liên hệ.

## Chức năng Admin

- Dashboard: KPI doanh thu/đơn/khách hàng/sản phẩm đang bán, biểu đồ doanh thu 6 tháng, đơn theo trạng thái, cơ cấu thanh toán, top sản phẩm bán chạy, đánh giá mới nhất, đơn gần đây, số đơn chờ xác nhận và sản phẩm sắp hết hàng — tất cả aggregate từ MongoDB.
- Sản phẩm & danh mục: tìm kiếm, lọc, phân trang, xem chi tiết, thêm/sửa/ẩn-hiện/xóa (chỉ xóa được sản phẩm chưa có đơn hàng, đánh giá và danh mục không còn sản phẩm; còn lại thì ẩn). Giá là số nguyên VND, giá gốc không thấp hơn giá bán; ẩn danh mục là ngừng bán mọi sản phẩm trong đó.
- Đơn hàng: tìm kiếm, lọc trạng thái/thanh toán, chuyển trạng thái theo quy tắc (`pending→confirmed→shipping`, hủy hoàn stock + voucher; đơn đang giao chờ khách xác nhận nhận hàng/trả hàng, admin không còn thao tác; khách không phản hồi sau 7 ngày thì đơn tự chuyển đã giao); đơn Thanh toán mock chưa trả tiền chỉ được hủy, chưa xác nhận/giao được. Doanh thu chỉ tính đơn đã thanh toán, chưa hủy, vào ngày đơn được thanh toán.
- Người dùng: tìm kiếm, lọc vai trò/trạng thái; chỉ quản lý tài khoản khách: khóa (đăng xuất khách khỏi mọi thiết bị), mở khóa, xóa (xóa mềm, giữ đơn hàng và đánh giá), đặt mật khẩu tạm cho khách quên mật khẩu (chưa có email). Không sửa hồ sơ khách, không đổi được vai trò; danh sách không hiện chính admin đang đăng nhập.
- Voucher: xem chi tiết kèm các đơn đã dùng, thêm/sửa, bật/tắt, xóa (chỉ voucher chưa dùng trong đơn nào), theo dõi `usedCount`; giới hạn lượt chung và số lần mỗi khách (tùy chọn, để trống = không giới hạn); mã riêng (không hiện ở trang voucher, ai biết mã vẫn dùng được); admin vẫn xem được voucher hết hạn/đã tắt.
- Đánh giá & Liên hệ: ẩn/hiện lại, xóa đánh giá; xem và trả lời yêu cầu liên hệ của khách. Tồn kho: xem, nhập/xuất (cộng/trừ, không ghi đè) và ngưỡng sắp hết hàng.
- Tài khoản: admin tự đổi mật khẩu trong menu tài khoản góc phải (`/admin/account`).

## Công nghệ

| Tầng | Công nghệ |
|---|---|
| Frontend | React 18, Vite, Tailwind CSS, React Router 7, Axios, Lucide React, Vitest, ESLint |
| Backend | Node.js, Express, Mongoose (MongoDB), JWT HS256 tự cài, scrypt hash mật khẩu, rate limit in-memory |
| Database | MongoDB (replica set) — 12 collections: users, auth_sessions, products, categories, carts, orders, payments, vouchers, wishlists, reviews, addresses, contacts; ảnh tải lên nằm trong GridFS (`images.files`, `images.chunks`) |

Kiến trúc backend: `Route → Controller → Service → Model`, lỗi tập trung qua `asyncHandler` + `ApiError` + `errorHandler`. Tạo/hủy đơn và thanh toán chạy trong MongoDB transaction, nên MongoDB bắt buộc chạy dạng replica set ([ADR 0002](docs/adr/0002-bat-buoc-mongodb-replica-set.md)).

## Cấu trúc thư mục

```
├── be/
│   ├── src/modules/       # auth, users, products, categories, carts, orders,
│   │                      # payments, vouchers, wishlists, reviews, addresses,
│   │                      # contacts, uploads, snapshot, admin — mỗi module route/controller/service/model
│   ├── src/middlewares/   # authMiddleware, errorHandler, notFound, rateLimit
│   ├── src/config/        # database connection
│   ├── src/docs/          # đặc tả OpenAPI phục vụ Swagger UI tại /api/docs
│   ├── scripts/           # create-admin, db-backup/restore, images-to-db, check-syntax, start-dev, migrate inventory
│   └── tests/             # node:test trên database *-test
├── fe/
│   └── src/{pages,components,services,contexts,hooks,routes,layouts,constants,utils}
├── scripts/e2e-browser.mjs # kiểm thử e2e trên Chrome headless (DB fresh-fruit-e2e-test)
├── docs/adr/              # quyết định kiến trúc (tồn kho, replica set, địa giới 2 cấp, đánh giá ẩn sau)
├── render.yaml            # Render Blueprint cho backend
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
npm run dev                 # chạy cả FE (:5173) và BE (:5001) song song
```

Nhận dữ liệu từ thành viên khác: đặt file snapshot vào `db-snapshot/fresh-fruit.backup.gz` **trước** khi chạy `npm run dev` — xem [Chuyển dữ liệu sang máy khác](#chuyển-dữ-liệu-sang-máy-khác).

Database mới (trống) chưa có admin. Đặt `ADMIN_EMAIL`, `ADMIN_PASSWORD` (8-128 ký tự, có chữ và số) trong `.env` rồi chạy một lần:

```bash
npm run create-admin        # tạo admin; email đã là admin thì không làm gì, email của khách thì từ chối
```

Sau đó đăng nhập `/admin-login` để nhập danh mục, sản phẩm (tải ảnh .jpg/.png/.webp từ máy, tối đa 5MB) và voucher. Ảnh được lưu trong MongoDB (GridFS), không ghi ra ổ đĩa.

Nâng cấp từ phiên bản lưu ảnh trong `be/uploads/`: chạy một lần `npm run images:to-db` để chuyển ảnh vào database (ảnh đã có thì bỏ qua, không xóa file cũ).

Nâng cấp từ phiên bản đánh giá phải duyệt trước: không cần chạy gì, server tự chuyển lúc khởi động (đánh giá chưa duyệt → ẩn, đã duyệt → hiện; xem `docs/adr/0004-danh-gia-hien-ngay-admin-an-sau.md`).

Nâng cấp từ phiên bản cho phép giá lẻ: `npm run migrate:prices` liệt kê sản phẩm có giá không nguyên (chỉ đọc); `npm run migrate:prices -- --apply` làm tròn các giá đó về số nguyên. Script chỉ làm tròn, không xóa dữ liệu; sản phẩm có giá gốc thấp hơn giá bán được liệt kê để admin tự sửa. Chưa chạy thì form sửa sản phẩm có giá lẻ sẽ báo lỗi giá phải là số nguyên.

### Chuyển dữ liệu sang máy khác

Không cần MongoDB Database Tools. Một file chứa toàn bộ database, gồm cả ảnh, trừ phiên đăng nhập.

**Máy có dữ liệu:**

```bash
npm run db:backup           # tạo db-snapshot/fresh-fruit.backup.gz (chỉ đọc database)
```

File có tài khoản (mật khẩu đã băm), địa chỉ, đơn hàng. Repo công khai nên `db-snapshot/` đã được gitignore: **gửi file riêng** cho thành viên, không commit.

**Máy nhận** (đã cài đặt như trên, MongoDB chạy replica set):

1. Đặt file vào `db-snapshot/fresh-fruit.backup.gz` trong thư mục project.
2. `npm run dev`: nếu database trong `MONGODB_URI` **còn trống**, backend tự nạp dữ liệu và ảnh rồi mới khởi động. Database đã có dữ liệu thì bỏ qua, không ghi đè.
3. Đăng nhập bằng tài khoản có sẵn trong dữ liệu (không cần `create-admin`).

Nạp thủ công: `npm run db:restore` (chỉ nạp vào database trống) hoặc `npm run db:restore -- --force` (xóa các collection có trong file rồi nạp lại). Cả hai lệnh nhận thêm đường dẫn file khác: `npm run db:backup -- <file>`, `npm run db:restore -- <file>`.

### Sao lưu và khôi phục

Toàn bộ dữ liệu, kể cả ảnh, nằm trong database. Dùng `npm run db:backup` / `db:restore` ở trên, hoặc [MongoDB Database Tools](https://www.mongodb.com/docs/database-tools/):

```bash
mongodump --uri "<MONGODB_URI>" --archive=backup/fresh-fruit.archive --gzip
mongorestore --uri "<MONGODB_URI>" --archive=backup/fresh-fruit.archive --gzip --drop   # khôi phục (--drop: thay collection hiện có)
```

## Deploy

Miễn phí với Vercel (FE), Render (BE) và MongoDB Atlas (DB); merge vào `main` là tự deploy. Hướng dẫn từng bước nằm trong `docs/deploy.md`, chỉ giữ ở máy (không đưa lên git), hỏi thành viên phụ trách deploy.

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
npm --prefix be test        # backend: node:test (hơn 220 test — auth, giỏ hàng, checkout, đơn, voucher, payment, admin, phân quyền, bảo mật HTTP)
npm --prefix be run check   # syntax check toàn bộ backend
npm --prefix fe test        # frontend: vitest (giỏ hàng, giảm giá, biểu đồ, lọc/phân trang, nhãn trạng thái, luật dùng chung với backend, component giỏ hàng/voucher, form sản phẩm và nút trạng thái đơn admin)
npm --prefix fe run lint    # eslint
npm --prefix fe run build   # production build
```

### Kiểm thử e2e trên trình duyệt

`scripts/e2e-browser.mjs` điều khiển Chrome headless qua DevTools Protocol (không cần thêm thư viện) và đi qua 45 bước: khách đăng ký, đăng nhập, thêm vào giỏ, đặt hàng COD, bị chặn ở `/admin`; admin đăng nhập, xác nhận đơn, xem chi tiết đơn, tìm sản phẩm, tải ảnh sản phẩm từ máy, xem chi tiết và xóa sản phẩm, mở các trang quản trị.

```bash
npm --prefix fe run build   # script dùng fe/dist qua vite preview (:4174)
npm run test:e2e
```

- Chạy trên database riêng **`fresh-fruit-e2e-test`** (cùng máy chủ MongoDB với `MONGODB_URI`): script xóa sạch database này, tự tạo bộ dữ liệu nhỏ của riêng e2e (vài danh mục, sản phẩm, voucher, đánh giá và admin với mật khẩu ngẫu nhiên), rồi tự bật API (:5001) và web (:4174). Database dev không bị đụng tới.
- Cần `MONGODB_URI` trong `.env`, và Google Chrome/Chromium (tự tìm ở vị trí cài mặc định; nếu khác thì đặt `CHROME_PATH`).
- Tắt `npm run dev` trước khi chạy: script dừng lại nếu cổng 5001 đang có API.
- Ảnh chụp từng bước và `results.json` nằm trong `e2e-output/` (đổi bằng `E2E_OUTPUT`). Có bước lỗi thì exit code là 1.

## Thanh toán

- **COD**: đơn ở `pending`, admin chuyển `confirmed → shipping`; khách bấm Đã nhận hàng (hoặc tự động sau 7 ngày) thì đơn sang `delivered` và được ghi nhận đã thanh toán (tự tạo/cập nhật bản ghi Payment).
- **Mock**: mô phỏng cổng online — `POST /api/payments` với `method: 'mock'` trả `paid` ngay và xác nhận đơn, chỉ khi đơn còn `pending`. Đơn mock chưa trả tiền: admin chỉ hủy được, không xác nhận/giao; quá 30 phút thì backend tự hủy (quét mỗi 5 phút). **Không phải tích hợp cổng thật.**

## Tài khoản & phân quyền

- Khách hàng đăng nhập tại `/login`, đăng ký tại `/register` (chỉ tạo role `customer`).
- Admin đăng nhập tại `/admin-login` — cổng riêng; backend từ chối đăng nhập sai cổng. Admin đầu tiên tạo bằng `npm run create-admin`.
- API `/api/admin/*` yêu cầu role `admin`; API giỏ hàng/đơn/payment/wishlist/review/address yêu cầu role `customer`.

## Quy ước

- Chữ hiển thị cho người dùng (giao diện, thông báo lỗi trả về từ API) bằng tiếng Việt; thuật ngữ theo [`GLOSSARY.md`](GLOSSARY.md).
- Màn hình chỉ hiển thị dữ liệu thật từ API, không viết cứng số liệu hay nội dung giả.
- Test backend chỉ chạy trên database có hậu tố `-test` (`be/tests/helpers/db.js`), không bao giờ đụng database dev.
- Quyết định kiến trúc ghi ở `docs/adr/`: [tồn kho chỉ nằm ở Product](docs/adr/0001-ton-kho-chi-nam-o-product.md), [bắt buộc replica set](docs/adr/0002-bat-buoc-mongodb-replica-set.md), [địa giới hành chính 2 cấp](docs/adr/0003-dia-gioi-hanh-chinh-2-cap.md), [đánh giá hiện ngay, Admin ẩn sau](docs/adr/0004-danh-gia-hien-ngay-admin-an-sau.md).

## Tài liệu liên quan

- **API:** Swagger UI tại `http://localhost:5001/api/docs` (đặc tả ở `be/src/docs/openapi.js`).
- **Schema:** các model Mongoose trong `be/src/modules/*/*.model.js`.
- **Nguồn ảnh sản phẩm hiện có:** [`docs/image-credits.md`](docs/image-credits.md).
