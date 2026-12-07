# Deploy miễn phí: Vercel (FE) + Render (BE) + MongoDB Atlas (DB)

```text
Trình duyệt ──> Vercel (fe/, file tĩnh)
     │
     └──API──> Render Free (be/, Node) ──> MongoDB Atlas M0 (dữ liệu + ảnh trong GridFS)
```

| Dịch vụ | Gói | Giới hạn cần biết |
|---|---|---|
| Vercel | Hobby (free) | Chỉ dùng cho mục đích phi thương mại |
| Render | Free | Không có truy cập trong 15 phút thì service ngủ; request đầu tiên sau đó chờ khoảng 1 phút. 750 giờ/tháng (đủ cho 1 service chạy cả tháng) |
| MongoDB Atlas | M0 (free) | 512MB dung lượng; có replica set nên transaction chạy được |

Sau khi cài xong, mỗi lần merge vào `main`:
- Vercel tự build lại FE.
- Render tự deploy lại BE **sau khi CI trên GitHub pass** (`autoDeployTrigger: checksPass` trong `render.yaml`).

Cấu hình nằm trong repo:
- `render.yaml`: service BE (thư mục `be`, gói free, region Singapore, health check `/api/health`)
- `fe/vercel.json`: mọi đường dẫn trả về `index.html`, để mở thẳng `/admin/...` hay `/products/...` không bị 404

## 1. MongoDB Atlas

1. Đăng nhập [cloud.mongodb.com](https://cloud.mongodb.com) → **Create** cluster → chọn **M0 (Free)**.
   - Provider **AWS**, region **Singapore (ap-southeast-1)**, cùng khu vực với Render để truy vấn nhanh.
   - Tên cluster tùy ý, ví dụ `fresh-fruit`.
2. **Database Access** → **Add New Database User**:
   - Authentication: Password. Username ví dụ `fresh-fruit-app`.
   - Bấm **Autogenerate Secure Password** (chỉ gồm chữ và số, không phải mã hóa ký tự trong URI) và lưu lại.
   - Role: **Read and write to any database**.
3. **Network Access** → **Add IP Address** → **Allow Access from Anywhere** (`0.0.0.0/0`).
   - Render Free không có IP cố định nên phải mở cho mọi IP. Bảo vệ dựa vào user + mật khẩu mạnh.
4. Cluster → **Connect** → **Drivers** → copy connection string, dạng:
   ```text
   mongodb+srv://fresh-fruit-app:<db_password>@fresh-fruit.xxxxx.mongodb.net/?retryWrites=true&w=majority&appName=fresh-fruit
   ```
   - Thay `<db_password>` bằng mật khẩu ở bước 2.
   - Thêm tên database `fresh-fruit` ngay sau `.mongodb.net/`:
   ```text
   mongodb+srv://fresh-fruit-app:<db_password>@fresh-fruit.xxxxx.mongodb.net/fresh-fruit?retryWrites=true&w=majority&appName=fresh-fruit
   ```
   Đây là **`MONGODB_URI`** dùng ở các bước sau. Không commit, không dán vào chat hay issue.

## 2. Nạp dữ liệu lên Atlas (từ máy đang có dữ liệu)

Chạy trong terminal của bạn, ở thư mục project, trên code đã có tính năng lưu ảnh trong database:

```powershell
# Một lần: chuyển ảnh cũ trong be/uploads vào database local (chạy lại được, ảnh đã có thì bỏ qua)
npm run images:to-db

# Tạo file snapshot từ database local (chỉ đọc)
npm run db:backup

# Nạp lên Atlas: biến môi trường đặt trong terminal được ưu tiên hơn .env
$env:MONGODB_URI = "<MONGODB_URI của Atlas>"
npm run db:restore
Remove-Item Env:MONGODB_URI
```

Kết quả mong đợi: `Đã nạp vào database fresh-fruit: addresses ..., products 32, ...; 42 ảnh.`

- Database Atlas đã có dữ liệu thì lệnh từ chối nạp. Muốn nạp lại từ đầu: `npm run db:restore -- --force`.
- Database mới không có dữ liệu cũ: bỏ qua bước này, đặt `ADMIN_EMAIL`/`ADMIN_PASSWORD` rồi chạy `npm run create-admin` với `MONGODB_URI` của Atlas như trên.

## 3. Render (backend)

Code phải có trên nhánh `main` trước, vì `render.yaml` deploy từ `main`.

1. [dashboard.render.com](https://dashboard.render.com) → **New** → **Blueprint** → chọn repo `fresh-fruit-ecommerce`. Render đọc `render.yaml` và hiện service `fresh-fruit-api`.
2. Nhập các biến được hỏi:
   - `MONGODB_URI`: chuỗi ở bước 1.
   - `CLIENT_URL`: tạm nhập `https://fresh-fruit.vercel.app`. Sửa lại ở bước 5 khi đã có domain thật.
   - `JWT_SECRET`: Render tự tạo chuỗi ngẫu nhiên, không cần nhập.
3. **Deploy Blueprint**. Đợi log hiện `MongoDB connected to fresh-fruit (replica set ...)` và `Fresh Fruit API listening on ...`.
4. Copy URL service, dạng `https://fresh-fruit-api.onrender.com` (có thể có hậu tố nếu tên đã bị dùng).
5. Kiểm tra trên trình duyệt: `https://<url-render>/api/health` trả `"success":true`.

Swagger tắt ở production. Muốn bật thì thêm biến `API_DOCS=true` trong **Environment**.

## 4. Vercel (frontend)

1. [vercel.com/new](https://vercel.com/new) → **Import** repo `fresh-fruit-ecommerce`.
2. **Root Directory**: bấm Edit → chọn `fe`. Framework Preset tự nhận **Vite**; giữ nguyên Build Command và Output Directory (`dist`).
3. **Environment Variables**: `VITE_API_URL` = `https://<url-render>/api` (có `/api`, không có `/` ở cuối).
4. **Deploy**. Copy domain production, dạng `https://fresh-fruit-xxxx.vercel.app`.
5. **Settings → Git**: kiểm tra Production Branch là `main`.

`VITE_API_URL` được gắn vào lúc build. Đổi biến này thì phải **Redeploy** để có hiệu lực.

## 5. Nối hai bên

1. Render → service `fresh-fruit-api` → **Environment** → sửa `CLIENT_URL` thành domain Vercel ở bước 4.4 (đúng `https://...`, không có `/` ở cuối). Chọn **Save, rebuild, and deploy**.
2. Mở domain Vercel:
   - Trang chủ hiện sản phẩm và ảnh. Lần đầu có thể chờ khoảng 1 phút để Render thức dậy.
   - Đăng nhập admin tại `/admin-login` bằng tài khoản có trong dữ liệu.
   - Thử tải một ảnh sản phẩm trong trang quản trị.
   - F5 ở một trang con như `/admin/products`: không bị 404.

Lỗi CORS trong console trình duyệt nghĩa là `CLIENT_URL` trên Render chưa khớp chính xác domain Vercel.

## Sau này

- Merge vào `main` → Vercel và Render tự deploy (Render chờ CI pass).
- Vercel tạo bản preview cho mỗi PR. Bản preview gọi cùng BE production nhưng bị CORS chặn, vì domain preview không có trong `CLIENT_URL`. Cần thì thêm domain đó vào `CLIENT_URL`, cách nhau bằng dấu phẩy.
- Sao lưu dữ liệu production: `$env:MONGODB_URI = "<Atlas>"; npm run db:backup -- db-snapshot/atlas.backup.gz` (`db-snapshot/` đã gitignore; file có dữ liệu khách hàng, không commit).
