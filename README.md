# GPA Tools (Gia Phúc Ân) — Storefront & Admin Platform

Nền tảng thương mại điện tử dụng cụ cầm tay & thiết bị cơ khí **GPA Tools** sử dụng hoàn toàn **TypeScript** cho cả Frontend và Backend, hỗ trợ triển khai trực tiếp trên **Vercel (Frontend + Vercel Serverless Functions)** và lưu trữ dữ liệu qua **MySQL**.

## Kiến trúc & Công nghệ

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, React Router (`react-router-dom`)
- **Backend REST API**: Node.js + TypeScript (`/api/*` cho Vercel Serverless Functions và `server.ts` cho môi trường local)
- **Database**: MySQL (`mysql2/promise`) qua lớp quản lý kết nối thống nhất tại `server/database/connection.ts` và `server/repositories/storeRepository.ts` (có cơ chế fallback tệp cục bộ khi chưa cấu hình biến môi trường MySQL ở preview).

## Biến môi trường

Sao chép `.env.example` thành `.env` (khi chạy local) hoặc khai báo trong **Vercel Project Settings -> Environment Variables**:

- `NODE_ENV`: `development` (local) hoặc `production` (Vercel)
- `DATABASE_URL`: Chuỗi kết nối MySQL (hoặc dùng bộ biến riêng `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_SSL`)
- `SESSION_SECRET`: Chuỗi bí mật ký phiên đăng nhập Admin (tối thiểu 16–32 ký tự ngẫu nhiên)
- `ADMIN_BOOTSTRAP_PASSCODE`: *(Tùy chọn)* Mật khẩu khởi tạo nhanh cho tài khoản quản trị môi trường
- `GEMINI_API_KEY`: *(Tùy chọn)* Khóa API cho tính năng Tư vấn kỹ thuật `/api/advisor`

## Chạy ở máy local

1. Cài đặt dependencies:
   ```bash
   npm install
   ```
2. Kiểm tra kiểu dữ liệu & biên dịch:
   ```bash
   npm run lint
   npm run build
   ```
3. *(Nếu kết nối MySQL)* Khởi tạo bảng & dữ liệu ban đầu:
   ```bash
   npm run db:seed
   ```
4. Chạy dev server (cổng 3000):
   ```bash
   npm run dev
   ```

## Triển khai lên Vercel

1. Đẩy mã nguồn lên GitHub và kết nối repository vào Vercel.
2. Vercel sử dụng cấu hình trong `vercel.json`:
   - Build Command: `npm run vercel-build` (`vite build`)
   - Output Directory: `dist`
   - Serverless Functions: toàn bộ thư mục `/api/**` (`/api/health`, `/api/advisor`, `/api/public/*`, `/api/admin/auth/login`, `/api/admin/auth/me`, `/api/admin/auth/logout`, `/api/admin/auth/[action]`, `/api/admin/*`)
3. Thiết lập đầy đủ các biến môi trường (`DATABASE_URL` hoặc `DB_*`, `SESSION_SECRET`, `ADMIN_BOOTSTRAP_PASSCODE`, `GEMINI_API_KEY`) trên Vercel Dashboard rồi Redeploy.
4. Truy cập `/admin` để tạo tài khoản Super Admin đầu tiên (nếu chưa đặt `ADMIN_BOOTSTRAP_PASSCODE`) và đăng nhập quản trị.
