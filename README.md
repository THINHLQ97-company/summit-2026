# summit-2026 · Bangkok trip page

Trang nội bộ cho chuyến công tác Domain Summit Asia 2026 (Bangkok, 5–7/12/2026): lịch từng ngày, vé, khách sạn, checklist dùng chung, đối tác cần gặp, ăn uống và số khẩn cấp.

- Đăng nhập bằng Google. Chỉ các email trong `ALLOWED_EMAILS` vào được. Phiên đăng nhập giữ **15 ngày**.
- Checklist và trạng thái gặp đối tác lưu trên server, ghi **ai** thay đổi và **lúc nào**, kèm nhật ký.
- **Không có dữ liệu cá nhân trong repo.** Vé, khách sạn, bảo hiểm, brief đối tác nằm trong `trip-data.json`, tải lên sau khi đăng nhập và lưu ở `DATA_DIR/db.json`.

## Biến môi trường

| Biến | Ý nghĩa |
|---|---|
| `PUBLIC_URL` | Địa chỉ trang, ví dụ `https://summit-2026.example.com` (không có `/` cuối) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | OAuth client của Google Cloud (xem bên dưới) |
| `SESSION_SECRET` | Chuỗi ngẫu nhiên ≥ 32 ký tự để ký cookie |
| `ALLOWED_EMAILS` | Các email Google được phép, phân cách bằng dấu phẩy |
| `DATA_DIR` | Thư mục lưu `db.json` (cần là ổ dữ liệu bền khi deploy) |
| `TRUST_PROXY` | `1` khi chạy sau reverse proxy |

## Tạo Google OAuth credential

1. Vào **Google Cloud Console** → tạo project mới (ví dụ `summit-2026`).
2. **APIs & Services → OAuth consent screen**: chọn *External*, điền tên ứng dụng và email hỗ trợ, scope chỉ cần `openid`, `email`, `profile`. Ở mục **Test users** thêm các email được phép.
3. **APIs & Services → Credentials → Create credentials → OAuth client ID** → *Web application*:
   - Authorized JavaScript origins: `PUBLIC_URL`
   - Authorized redirect URIs: `PUBLIC_URL/auth/google/callback`
4. Sao chép **Client ID** và **Client secret** vào biến môi trường.

Server vẫn kiểm `ALLOWED_EMAILS` ở mỗi request, nên xoá một email khỏi biến này là thu hồi quyền ngay.

## Chạy local

```bash
cp .env.example .env   # điền giá trị, PUBLIC_URL=http://localhost:8870
node server.js
```
Thêm `http://localhost:8870/auth/google/callback` vào redirect URIs nếu muốn đăng nhập thật khi chạy local.
