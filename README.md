# Đói Thì Alo

Xem [hướng dẫn Alo AI](ALO-AI.md) để chạy bản tích hợp chatbot.

Website đặt món ăn và giao hàng, đồ án môn Phân tích Thiết kế Hệ thống thông tin (STU, 2026).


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

## Chọn địa chỉ trên bản đồ

Hộp thoại thêm địa chỉ có nút "Chọn trên bản đồ": kéo bản đồ để đặt ghim, ô số nhà và khu vực tự điền theo vị trí. Dùng bản đồ OpenStreetMap (Leaflet) và tra địa chỉ bằng Nominatim, không cần khóa API hay thẻ thanh toán, nhưng cần có mạng. Nominatim chỉ hợp với lượng truy cập nhỏ như demo đồ án. Chạy thật với nhiều người dùng thì nên đổi sang dịch vụ có hợp đồng.

## Tài khoản dùng thử

Mọi tài khoản đều có mật khẩu `Alo@12345`. Ô đăng nhập nhận cả email lẫn số điện thoại. Trang đăng nhập có bốn nút điền sẵn, lần lượt là `khach1`, `quan1`, `shipper1` và `admin`.

Số đơn bên dưới tính lúc vừa nạp dữ liệu mẫu, sẽ đổi khi bạn đặt thử. Hai đơn "chờ quán xác nhận" nạp sẵn chỉ tồn tại khoảng 6 đến 8 phút sau lần chạy đầu, vì quá 10 phút quán chưa xác nhận thì đơn tự hủy (BR07). Muốn thấy đơn ở cột "Mới" của quán thì tự đặt một đơn.

### Quản trị viên

| Email | Tên | Điện thoại |
|---|---|---|
| `admin@doithialo.vn` | Quản trị Đói Thì Alo | 0900000001 |

Lúc mới nạp, admin có sẵn một quán chờ duyệt (`quan11`) và ba đơn đã xác nhận, đang làm hoặc món đã xong mà chưa có shipper, nên thử duyệt quán và phân công shipper được ngay.

### Khách hàng

| Email | Tên | Địa chỉ đã lưu | Đặt được ở quán nào | Đơn lúc mới nạp |
|---|---|---|---|---|
| `khach1@doithialo.vn` | Nguyễn Minh Anh, 0901234501 | Nhà: 25/4 Lê Văn Sỹ, Quận 3 (mặc định). Công ty: 68 Nguyễn Huệ, Quận 1 | Cả hai địa chỉ đặt được 8 quán, trừ Cơm Tấm Cô Ba (cách 9,7 và 10,7 km, bán kính giao 6 km) và Cơm Gà Xối Mỡ Thủ Đức (cách 9,7 và 9,1 km, bán kính giao 9 km). Từ Công ty, Bún Bò O Hà cách đúng 6 km nên vẫn đặt được | 25 đơn: 19 đã giao, 1 quán đã xác nhận, 3 bị từ chối, 1 bị hủy, 1 giao không thành |
| `khach2@doithialo.vn` | Trần Quốc Bảo, 0901234502 | Ký túc xá: 180 Cao Lỗ, Quận 8 | Chỉ Cơm Tấm Cô Ba (1,2 km), các quán khác ở xa quá bán kính giao | 3 đơn: 1 đã giao, 1 đang giao, 1 chờ quán xác nhận |
| `khach3@doithialo.vn` | Lê Thị Cẩm Tú, 0901234503 | Nhà: 12 Phan Xích Long, Phú Nhuận (mặc định). Nhà bạn: 301 Xô Viết Nghệ Tĩnh, Bình Thạnh | Nhà: Phở Hẻm 24, Bếp Chay An Lạc, Bún Bò O Hà, Chè Bà Năm, Nướng Bếp Than Gò Vấp, Ăn Vặt Cô Lan. Nhà bạn: Phở Hẻm 24, Bếp Chay An Lạc, Nướng Bếp Than Gò Vấp, Ăn Vặt Cô Lan, Cơm Gà Xối Mỡ Thủ Đức | 12 đơn: 7 đã giao, 1 chờ quán xác nhận, 1 từ chối, 1 hủy, 2 giao không thành |
| `khach4@doithialo.vn` | Phạm Hoàng Long, 0901234504 | Nhà: 45 Nguyễn Văn Quá, Gò Vấp | Nướng Bếp Than Gò Vấp (1,1 km), Ăn Vặt Cô Lan, Bếp Chay An Lạc, Phở Hẻm 24, Bún Bò O Hà | 14 đơn: 12 đã giao, 1 đang làm món, 1 bị từ chối |
| `khach5@doithialo.vn` | Võ Ngọc Hân, 0901234505 | Nhà: 9 Hoàng Hoa Thám, Tân Bình (mặc định). Công ty: 55 Nguyễn Thị Thập, Quận 7 | Nhà: Bún Bò O Hà (1,4 km), Bếp Chay An Lạc, Phở Hẻm 24, Nướng Bếp Than Gò Vấp, Chè Bà Năm, Ăn Vặt Cô Lan. Công ty: Trà Sữa Mây (1,2 km), Bánh Mì Chú Tư | 17 đơn: 11 đã giao, 1 quán đã xác nhận, 1 món xong chờ shipper, 1 từ chối, 2 hủy, 1 giao không thành |

Quán nào ngoài bán kính giao hoặc đang đóng cửa thì nút Thêm bị khóa và trang quán ghi rõ lý do (BR04). Bún Bò O Hà chỉ bán từ 05:30 đến 11:30 nên buổi chiều sẽ hiện "Đã đóng".

### Chủ quán

Mỗi tài khoản chủ quán gắn với đúng một quán.

| Email | Chủ quán | Quán, khu vực | Giờ bán | Lúc mới nạp |
|---|---|---|---|---|
| `quan1@doithialo.vn` | Nguyễn Thị Ba, 0923000001 | Cơm Tấm Cô Ba, Quận 8 | 06:30 đến 22:00 | 12 món. Đơn của `khach2`: 1 chờ xác nhận (trả tiền mặt, ghi chú "Ít cơm, nhiều mỡ hành.") và 1 đang giao bởi `shipper1` |
| `quan2@doithialo.vn` | Trần Văn Hòa, 0923000002 | Phở Hẻm 24, Quận 3 | 06:00 đến 23:00 | 8 món. 1 đơn của `khach1` đã xác nhận và đã trả online, chưa có shipper |
| `quan3@doithialo.vn` | Lê Văn Tư, 0923000003 | Bánh Mì Chú Tư, Quận 4 | 06:00 đến 21:30 | 7 món. 1 đơn của `khach5` món đã xong, chờ shipper |
| `quan4@doithialo.vn` | Phạm Đức Thành, 0923000004 | Nướng Bếp Than Gò Vấp, Gò Vấp | 10:00 đến 23:00 | 9 món. 1 đơn của `khach4` đang làm |
| `quan5@doithialo.vn` | Huỳnh Thị Năm, 0923000005 | Chè Bà Năm, Quận 5 | 10:00 đến 22:30 | 7 món. 1 đơn của `khach3` chờ xác nhận, đã trả online |
| `quan6@doithialo.vn` | Đặng Mỹ Linh, 0923000006 | Trà Sữa Mây, Quận 7 | 08:00 đến 22:30 | 10 món. 1 đơn của `khach5` đã xác nhận, `shipper1` đã nhận |
| `quan7@doithialo.vn` | Võ Thanh Tâm, 0923000007 | Bếp Chay An Lạc, Phú Nhuận | 07:00 đến 21:00 | 7 món |
| `quan8@doithialo.vn` | Ngô Thị Hà, 0923000008 | Bún Bò O Hà, Tân Bình | 05:30 đến 11:30 | 6 món. Chỉ bán buổi sáng |
| `quan9@doithialo.vn` | Cao Thị Lan, 0923000009 | Ăn Vặt Cô Lan, Bình Thạnh | 11:00 đến 23:00 | 7 món |
| `quan10@doithialo.vn` | Lý Văn Phúc, 0923000010 | Cơm Gà Xối Mỡ Thủ Đức, TP. Thủ Đức | 10:00 đến 21:30 | 6 món |
| `quan11@doithialo.vn` | Phan Thị Sáu, 0923000011 | Bánh Cuốn Nóng Bà Sáu, Quận 6 | 06:00 đến 14:00 | Đang chờ duyệt, 2 món |
| `quan12@doithialo.vn` | Trịnh Văn Biển, 0923000012 | Hải Sản Biển Xanh, Quận 4 | 16:00 đến 23:30 | Bị từ chối, 1 món |

Hai tài khoản cuối đăng nhập được và vào cổng quản lý quán như bình thường. `quan11` thấy dòng báo quán đang chờ duyệt, khách chưa thấy quán trên trang chủ, nhưng chủ quán vẫn sửa được thông tin và thực đơn. `quan12` thấy lý do bị từ chối: "Giấy phép kinh doanh chưa hợp lệ. Hãy bổ sung giấy phép còn hạn rồi đăng ký lại."

### Shipper

| Email | Tên | Điện thoại | Lúc mới nạp |
|---|---|---|---|
| `shipper1@doithialo.vn` | Hoàng Văn Tâm | 0912000001 | Đang giữ 2 đơn: đang giao đơn Cơm Tấm Cô Ba cho `khach2`, và đã nhận đơn Trà Sữa Mây của `khach5` (chưa lấy món). Đã giao 9 đơn, 2 đơn giao không thành |
| `shipper2@doithialo.vn` | Lương Đức Thắng | 0912000002 | Không giữ đơn nào, đã giao 8 đơn |
| `shipper3@doithialo.vn` | Bùi Thanh Sơn | 0912000003 | Không giữ đơn nào, đã giao 22 đơn, 1 đơn giao không thành |
| `shipper4@doithialo.vn` | Đỗ Quang Huy | 0912000004 | Không giữ đơn nào, đã giao 11 đơn, 1 đơn giao không thành |

Tab "Đơn mới" của mọi shipper có sẵn 3 đơn chưa ai nhận: Phở Hẻm 24, Bánh Mì Chú Tư và Nướng Bếp Than Gò Vấp. Mỗi shipper giữ tối đa 3 đơn cùng lúc (BR10).

### Chọn tài khoản nào để thử gì

- Đặt một đơn từ đầu đến khi giao xong: `khach2` với quán `quan1`, vì đây là cặp duy nhất ở gần nhau.
- Đơn bị từ chối, bị hủy, giao không thành: xem lịch sử đơn của `khach1` và `khach3`.
- Nhận đơn từ chợ đơn khi đang trống tay: `shipper2`.
- Duyệt hoặc từ chối quán: `admin` với `quan11`. Muốn xem phía chủ quán thấy gì sau khi bị từ chối thì đăng nhập `quan12`.
- Đổi địa chỉ lúc thanh toán và xem phí giao đổi theo khoảng cách: `khach1` hoặc `khach3`, vì hai địa chỉ của họ cùng đặt được ở nhiều quán. `khach5` cũng có hai địa chỉ nhưng không quán nào với tới cả hai.

## Thử một vòng đời đơn hàng

Mở ba cửa sổ trình duyệt (hoặc một cửa sổ thường và hai cửa sổ ẩn danh):

1. **Khách** (`khach2`): chọn khu vực ở góc trên, mở quán "Cơm Tấm Cô Ba", thêm món, nhập mã `ALO10`, đặt hàng. Dùng `khach2` vì địa chỉ ký túc xá ở Quận 8 nằm trong bán kính giao của quán, còn `khach1` ở Quận 3 cách quán khoảng 10 km nên không đặt được.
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
