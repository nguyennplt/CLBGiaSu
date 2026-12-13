# CLB Gia sư HCMUE

Ứng dụng web quản lý lớp dạy, xét duyệt hồ sơ gia sư, ứng tuyển, giao lớp và đối soát phí cho Câu lạc bộ Gia sư Trường Đại học Sư phạm TP. Hồ Chí Minh (HCMUE).

## Yêu cầu

- Node.js 24 trở lên.

## Cài đặt và chạy

```powershell
npm install
npm run demo
```

Mở ứng dụng tại http://127.0.0.1:3000.

Chạy chế độ phát triển (Vite + API):

```powershell
# Terminal 1
npm run server

# Terminal 2
npm run dev
```

## Tài khoản đăng nhập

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
