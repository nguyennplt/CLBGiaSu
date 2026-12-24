# CLB Gia sư HCMUE

Ứng dụng web quản lý lớp dạy, xét duyệt hồ sơ gia sư, ứng tuyển, giao lớp và đối soát phí cho Câu lạc bộ Gia sư Trường Đại học Sư phạm TP. Hồ Chí Minh (HCMUE).

## Yêu cầu

- Node.js 24 trở lên.

## Cài đặt và chạy

Mở PowerShell tại thư mục CLBGiaSu chứa `package.json`. Cài thư viện một lần bằng `npm.cmd install`, sau đó chọn một trong hai chế độ dưới đây.

### Chạy demo

Chạy `npm.cmd run demo` rồi mở http://127.0.0.1:3000. Chế độ này dùng dữ liệu mẫu trong RAM, không cần MongoDB hay tệp `.env`. Khi dừng máy chủ, các thay đổi trong phiên demo sẽ mất. Nhấn Ctrl+C để dừng trước khi chuyển chế độ.

### Chạy với MongoDB

**Chuẩn bị MongoDB lần đầu** — Chọn một trong hai cách dưới đây. Nếu đã có cụm Atlas của nhóm, bỏ qua bước tạo cụm và chuyển đến bước 1.

- **MongoDB Atlas (nhóm sử dụng):** Đăng nhập [Atlas](https://cloud.mongodb.com/), tạo hoặc chọn dự án, mở **Clusters → Create**, chọn gói Free, đặt tên cụm và tạo cụm. Trong **Database & Network Access → Database Users**, tạo người dùng có quyền `readWrite` trên `CLB_GIA_SU`. Tại **IP Access List → Add IP Address**, thêm IP công khai của máy chạy ứng dụng và chờ trạng thái Active. Chọn **Connect → Drivers → Node.js** để lấy URI cho bước 2. Không cần cài MongoDB Server trên máy khi dùng Atlas.
- **MongoDB trên Windows:** Tải bản MSI của [MongoDB Community Server](https://www.mongodb.com/try/download/community), chọn **Complete → Install MongoD as a Service → Install**. Mở `services.msc` và kiểm tra dịch vụ MongoDB ở trạng thái Running. Để chạy các nghiệp vụ dùng giao dịch nhiều tài liệu, [cấu hình replica set](https://www.mongodb.com/docs/manual/tutorial/convert-standalone-to-replica-set/) hoặc dùng Atlas.

**1. Tạo tệp cấu hình** cùng cấp với `package.json`. Lệnh sau giữ nguyên tệp nếu bạn đã cấu hình trước đó.

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

**2. Mở `.env`** và giữ `MONGODB_DB=CLB_GIA_SU`. Điền một giá trị cho `MONGODB_URI` theo môi trường.

- **Atlas** — Nhờ quản trị viên thêm IP công khai hiện tại của bạn vào IP Access List và cấp tài khoản cơ sở dữ liệu có quyền `readWrite` trên `CLB_GIA_SU`. Lấy chuỗi kết nối từ Connect → Drivers của cụm, thay các phần giữ chỗ bằng thông tin được cấp riêng. Mã hóa các ký tự đặc biệt trong tên đăng nhập và mật khẩu theo chuẩn URL.
- **MongoDB trên máy** — Khởi động MongoDB. Nếu dùng cổng mặc định và không bật xác thực, đặt `MONGODB_URI=mongodb://127.0.0.1:27017/CLB_GIA_SU`. Các nghiệp vụ dùng giao dịch nhiều tài liệu cần replica set.

Chỉ đưa `.env.example` chứa giá trị mẫu lên Git. Không gửi chuỗi kết nối thật vào nhóm hoặc đưa tệp `.env` lên GitHub.

**3. Khởi tạo CSDL mới** bằng `npm.cmd run db:indexes`. Lệnh này tạo các collection còn thiếu trong 14 collection và bổ sung index duy nhất của `TAI_KHOAN`, `HO_SO_GIA_SU`. Nếu phát hiện dữ liệu trùng, hãy kiểm tra trường được báo lỗi trước khi chạy lại. Có thể bỏ qua bước này nếu CSDL dùng chung đã được khởi tạo.

**4. Biên dịch và chạy** ứng dụng.

```powershell
npm.cmd run build
npm.cmd start
```

Khi Terminal báo `MongoDB · Đã kết nối CLB_GIA_SU, đủ 14 bộ sưu tập.`, mở http://127.0.0.1:3000. Nếu kết nối thất bại, kiểm tra URI, quyền của tài khoản và IP đã cấp trên Atlas hoặc trạng thái dịch vụ MongoDB trên máy.

### Phát triển với Vite và API

Sau khi cấu hình MongoDB, mở hai Terminal riêng trong thư mục dự án.

```powershell
# Terminal 1
npm.cmd run server

# Terminal 2
npm.cmd run dev
```

## Tài khoản đăng nhập demo

Các tài khoản dưới đây dùng cho chế độ demo. Lệnh khởi tạo MongoDB không tạo tài khoản mẫu.

| Tài khoản | Mật khẩu | Vai trò |
| --- | --- | --- |
| `Admin` | `Admin@123` | Điều phối CLB |
| `GS1` | `GS1@123` | Gia sư đã duyệt |
| `clb@example.test` | `DemoGiaSu!2026` | Điều phối CLB |
| `an@example.test` | `DemoGiaSu!2026` | Gia sư Minh An (đã duyệt) |
| `binh@example.test` | `DemoGiaSu!2026` | Gia sư Gia Bình (đã duyệt) |
| `linh@example.test` | `DemoGiaSu!2026` | Gia sư Hoài Linh (chờ duyệt) |

## Kiểm thử

```powershell
npm run build
npm run test:e2e
```

## Cấu trúc mã nguồn

```text
CLBGiaSu/
├── shared/domain.ts      # Kiểu dữ liệu dùng chung
├── server/               # API Express và xử lý nghiệp vụ
├── web/
│   ├── main.tsx          # Điểm vào ứng dụng và điều hướng
│   ├── assets/           # Hình ảnh và logo CLB
│   ├── styles/           # CSS giao diện
│   ├── components/       # Thành phần dùng chung
│   └── pages/            # Các màn hình chức năng
└── tests/e2e/            # Kiểm thử trình duyệt Playwright
```
