# Đói Thì Alo

Website đặt món ăn và giao hàng, đồ án môn Phân tích Thiết kế Hệ thống thông tin (STU, 2026).
Nhóm: Đặng Hiếu Trung (DH52302138), Trần Đức Nhật (DH52301419), lớp D23_TH09. GVHD: cô Trần Thị Như Ý.

Một ứng dụng, bốn cổng theo vai trò: **khách hàng**, **quán ăn**, **shipper**, **quản trị viên**.
Làm đủ 28 chức năng (FR01 đến FR28), 17 quy tắc nghiệp vụ (BR01 đến BR17) và 9 yêu cầu phi chức năng của báo cáo.

## Chạy trên máy (Windows, macOS, Linux)

Cần **Node.js 22.13 trở lên** (kiểm tra bằng `node -v`). Không cần cài cơ sở dữ liệu: dùng SQLite có sẵn trong Node.

```bash
npm install
npm run dev
```

Mở http://localhost:5173. Lần chạy đầu tự tạo cơ sở dữ liệu và nạp dữ liệu mẫu (12 quán, 82 món, hơn 70 đơn ở đủ trạng thái, 6 mã khuyến mãi).

Chạy như bản thật, một tiến trình duy nhất, giao diện do máy chủ phục vụ luôn:

```bash
npm start
```

Mở http://localhost:4000.

| Lệnh | Việc làm |
|---|---|
| `npm run dev` | API (cổng 4000) và giao diện (cổng 5173) cùng lúc, tự tải lại khi sửa mã |
| `npm start` | Build giao diện rồi chạy máy chủ ở cổng 4000 |
| `npm test` | 46 bài kiểm thử API, chạy trên CSDL tạm trong bộ nhớ |
| `npm run typecheck` | Kiểm tra kiểu TypeScript cho cả API và giao diện |
| `npm run seed` | **Xóa hết dữ liệu** và nạp lại dữ liệu mẫu (cần tắt máy chủ trước) |
| `npm run backup` | Sao lưu CSDL ra `apps/api/data/backups` (giữ 7 bản gần nhất) |

Muốn xóa sạch dữ liệu và làm lại từ đầu: tắt máy chủ, xóa thư mục `apps/api/data`, chạy lại.

## Tài khoản dùng thử

Mật khẩu chung: `Alo@12345`. Trang đăng nhập có sẵn bốn nút điền nhanh.

| Vai trò | Email |
|---|---|
| Khách hàng | `khach1@doithialo.vn` đến `khach5@doithialo.vn` |
| Chủ quán | `quan1@doithialo.vn` (Cơm Tấm Cô Ba) đến `quan10@...`; `quan11@...` đang chờ duyệt; `quan12@...` bị từ chối |
| Shipper | `shipper1@doithialo.vn` đến `shipper4@doithialo.vn` |
| Quản trị viên | `admin@doithialo.vn` |

## Thử một vòng đời đơn hàng

Mở ba cửa sổ trình duyệt (hoặc một cửa sổ thường và hai cửa sổ ẩn danh):

1. **Khách** (`khach1`): chọn khu vực ở góc trên, mở quán "Cơm Tấm Cô Ba", thêm món, nhập mã `ALO10`, đặt hàng.
2. **Quán** (`quan1`): đơn mới hiện ngay ở cột "Mới" kèm đồng hồ đếm ngược 10 phút. Bấm Xác nhận đơn, Bắt đầu làm, Món xong.
3. **Shipper** (`shipper1`): tab "Đơn mới", Nhận đơn, Đã lấy món, Đã giao xong.
4. Quay lại cửa sổ khách: trạng thái tự cập nhật theo từng bước, giao xong thì đánh giá được.
5. **Quản trị** (`admin`): xem thống kê, duyệt `quan11`, tạo mã khuyến mãi, phân công shipper cho một đơn.

Thanh toán trực tuyến là **giả lập**: hộp thoại cho chọn "thành công" hoặc "thất bại" để thử cả hai nhánh (BR06). Không có tiền thật đi qua.

## Biến môi trường (tùy chọn)

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `PORT` | `4000` | cổng máy chủ |
| `DB_PATH` | `apps/api/data/dta.db` | đường dẫn tệp CSDL |
| `JWT_SECRET` | khóa mặc định | **đặt khi chạy thật**, nếu không máy chủ cảnh báo |
| `COOKIE_SECURE` | `false` | đặt `true` khi chạy sau HTTPS |
| `TIME_SHIFT_HOURS` | `0` | lệch giờ của ứng dụng, chỉ để trình diễn (xem bên dưới) |

Đặt biến trên Windows:

```powershell
# PowerShell
$env:TIME_SHIFT_HOURS = "8"; npm run dev
```

```bat
:: cmd
set TIME_SHIFT_HOURS=8 && npm run dev
```

**Quán đóng cửa thì không đặt được (BR04).** Mỗi quán có giờ mở riêng, chủ yếu từ 06:30 đến 22:00. Nếu bạn demo lúc khuya hoặc sáng sớm, mọi quán sẽ hiện "Đã đóng" và nút Thêm bị khóa. Đặt `TIME_SHIFT_HOURS` để đẩy đồng hồ của ứng dụng về giờ ban ngày (ví dụ chạy lúc 02:00 thì đặt `10`). Máy khách tự đồng bộ theo giờ máy chủ nên đồng hồ đếm ngược vẫn đúng. Đừng dùng biến này khi chạy thật.

## Cấu trúc

```
apps/api        Express 5 + SQLite (node:sqlite) + zod; domain, service, repository tách lớp
apps/web        React 19 + Vite + MUI 9 (+ MUI X DataGrid, Charts) + TanStack Query + React Router
packages/shared kiểu dữ liệu dùng chung cho API và giao diện (@dta/shared)
docs/           tài liệu (xem bảng dưới)
```

| Tài liệu | Nội dung |
|---|---|
| [docs/DESIGN.md](docs/DESIGN.md) | ngôn ngữ thiết kế, màu, chữ, bố cục, các mẫu thiết kế đã dùng |
| [docs/FRONTEND.md](docs/FRONTEND.md) | cấu trúc giao diện, quy ước, danh mục thành phần, lưu ý MUI v9 |
| [docs/BACKEND.md](docs/BACKEND.md) | các lớp của API, máy trạng thái đơn, sự kiện, lịch tự hủy, sao lưu |
| [docs/API.md](docs/API.md) | danh sách endpoint, bảng chuyển trạng thái, mã lỗi |
| [docs/TRACEABILITY.md](docs/TRACEABILITY.md) | từng FR, BR, NFR nằm ở màn hình nào, endpoint nào, kiểm thử nào |
| [docs/KE_HOACH_10_TUAN.md](docs/KE_HOACH_10_TUAN.md) | chia khối lượng thành 10 tuần cho nhóm hai người |

## Thư viện chính

- **Giao diện:** MUI 9 (Material Design), MUI X Data Grid và Charts, TanStack Query, React Router 7, Bricolage Grotesque và Be Vietnam Pro (tự lưu trong gói, không tải từ mạng).
- **API:** Express 5, zod 4, jsonwebtoken, bcryptjs, `node:sqlite`.
- **Mẫu thiết kế:** Singleton, Repository, Service layer, State, Strategy, Factory, Adapter, Observer, Chain of Responsibility, Facade, Provider. Bảng đầy đủ ở [docs/DESIGN.md](docs/DESIGN.md).

## Những điều cần nói thật

- **Ảnh món là minh họa vẽ bằng mã (SVG)**, không phải ảnh chụp. Quán và món trong dữ liệu mẫu là bịa. Khi có ảnh thật, điền đường dẫn vào cột `image_url` của bảng `dishes`, giao diện sẽ dùng ảnh thay cho minh họa.
- **Thanh toán trực tuyến là giả lập** (`apps/api/src/domain/payment/mockGateway.ts`). Cổng thật chỉ cần viết thêm một bộ chuyển đổi cùng giao diện `PaymentGateway`.
- **Giỏ hàng nằm ở trình duyệt**, máy chủ tính lại toàn bộ giá khi báo giá và khi đặt, nên sửa giá phía khách không có tác dụng.
- **Chưa có:** dark mode, thông báo đẩy ra ngoài trình duyệt, bản đồ và định tuyến thật (phí giao tính theo khoảng cách giữa các khu vực), tiếng Anh.
- **Đã kiểm tra:** 46 bài kiểm thử API; chạy thật bằng trình duyệt cả bốn cổng (đặt hàng COD và online, quán xử lý, shipper giao, khách đánh giá, quản trị duyệt quán, quản lý khuyến mãi, tài khoản, phân công); quét trợ năng bằng axe-core không còn lỗi trên 26 màn hình, ở cả màn hình máy tính và điện thoại. **Chưa kiểm tra** trên Safari/iOS thật và chưa đo tải nặng.
