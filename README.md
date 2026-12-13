# CLB Gia sư HCMUE (Bản giao diện & Mock API trong bộ nhớ)

Ứng dụng web quản lý lớp, xét duyệt hồ sơ gia sư, ứng tuyển, giao lớp và đối soát phí cho **CLB Gia sư Trường Đại học Sư phạm TP. Hồ Chí Minh (HCMUE)**.

Phiên bản này **không kèm cơ sở dữ liệu thật** (chạy bằng bộ nhớ tạm trong RAM tại `server/database.ts` + dữ liệu mẫu `server/seed.ts`) để có thể chạy giao diện và kiểm thử đầy đủ mọi luồng nghiệp vụ ngay lập tức, đồng thời sẵn sàng cho thành viên phụ trách database thay thế lớp lưu trữ.

## Yêu cầu môi trường

- **Node.js 24** trở lên (không cần cài MongoDB hay Docker).

## Chạy nhanh ứng dụng

```powershell
npm install
npm run demo
```

Mở trình duyệt tại: http://127.0.0.1:3000

Nếu muốn phát triển giao diện với hot-reload (Vite + API mock):

```powershell
# Terminal 1: chạy Mock API (cổng 3000)
npm run server

# Terminal 2: chạy giao diện Vite (cổng 5173, tự proxy /api -> 3000)
npm run dev
```

## Tài khoản demo có sẵn

| Tên đăng nhập / Email | Mật khẩu | Vai trò |
| --- | --- | --- |
| `Admin` | `Admin@123` | Điều phối CLB |
| `GS1` | `GS1@123` | Gia sư đã duyệt hồ sơ |
| `clb@example.test` | `DemoGiaSu!2026` | Điều phối CLB |
| `an@example.test` | `DemoGiaSu!2026` | Gia sư Minh An (đã duyệt) |
| `binh@example.test` | `DemoGiaSu!2026` | Gia sư Gia Bình (đã duyệt) |
| `linh@example.test` | `DemoGiaSu!2026` | Gia sư Hoài Linh (chờ duyệt hồ sơ) |

> Mẹo: Dùng hai cửa sổ trình duyệt khác nhau (hoặc một cửa sổ thường + một cửa sổ ẩn danh) để đăng nhập song song vai trò Điều phối CLB và Gia sư.

## Chạy kiểm thử tự động (Playwright E2E)

```powershell
# Cài trình duyệt Playwright (chỉ cần chạy lần đầu nếu không dùng Chrome có sẵn)
npx playwright install chromium

# Chạy toàn bộ 7 bài kiểm thử E2E (tìm lớp, đăng nhập, giao lớp, đối soát, bổ sung minh chứng)
npm run test:e2e
```

Trên Windows có sẵn Google Chrome, có thể trỏ trực tiếp không cần tải Chromium:

```powershell
$env:PLAYWRIGHT_CHROMIUM_EXECUTABLE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
npm run test:e2e
```

## Hướng dẫn cho thành viên tích hợp Database thật

- **Kiểu dữ liệu dùng chung:** `shared/domain.ts` định nghĩa đầy đủ toàn bộ thực thể (`User`, `TutorProfile`, `Parent`, `TutoringRequest`, `Application`, `Assignment`, `Declaration`, `Receipt`, `Incident`, `RefundCase`, `Disbursement`, `StatusEntry`).
- **Lớp lưu trữ cần thay thế:** `server/database.ts` hiện dùng `createMemoryDatabase()` lưu 14 tập dữ liệu trong RAM và hỗ trợ `transact()`. Bạn chỉ cần thay lớp lưu trữ này bằng kết nối CSDL thật (MongoDB, PostgreSQL, MySQL, Prisma…) mà không cần đổi giao diện `web/` hay hợp đồng API `/api/*`.
- **Các nhóm API hiện có:**
  - `server/accounts.ts`: `/api/auth/register`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`
  - `server/profiles.ts`: `/api/profile`, `/api/profiles`, `/api/profiles/:id`, `/api/profiles/:id/review` (có công tắc `requireEvidence` và `evidenceRequestNote`)
  - `server/requests.ts`: `/api/public/requests`, `/api/overview`, `/api/requests`, `/api/applications`
  - `server/payments.ts`: `/api/assignments`, `/api/assignments/:id/contact`, `/api/assignments/:id/declarations`, `/api/assignments/:id/reconcile`, `/api/receipts`
  - `server/incidents.ts`: sự cố, hủy đơn/lần giao, mốc dạy thực tế, hoàn phí
  - `server/reports.ts`: `/api/reports`, `/api/reports.xlsx`
