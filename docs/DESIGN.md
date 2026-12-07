# Đói Thì Alo: thiết kế giao diện và kiến trúc

## 1. Bối cảnh thiết kế

- **Sản phẩm:** website đặt món ăn và giao hàng cho khu vực TP.HCM, giọng Nam Bộ, gần gũi. "Alo" là tiếng gọi điện đặt món.
- **Người dùng:** khách hàng (sinh viên, dân văn phòng, đặt bằng điện thoại), quán ăn nhỏ (xử lý đơn trên máy tính bảng hoặc laptop), shipper (một tay, ngoài nắng, màn hình điện thoại), quản trị viên (máy tính).
- **Việc chính của từng màn hình:** khách chọn món và đặt trong tối đa 3 màn hình (NFR07); quán thấy đơn mới ngay; shipper bấm một nút cho mỗi bước; quản trị viên xử lý đơn có vấn đề.

## 2. Kế hoạch thiết kế (design tokens)

### Màu (lấy từ gốm lam Bát Tràng, không dùng đỏ cam quen thuộc của app giao đồ ăn)

| Tên | Hex | Dùng cho |
|---|---|---|
| Lam sứ | `#1D3E9A` | màu chính: nút, liên kết, thanh điều hướng |
| Nghệ | `#F6B800` | một nút chính tạo tiền trên mỗi màn hình (Đặt hàng, Thêm vào giỏ, Nhận đơn); chữ trên nút là mực |
| Ớt | `#C8301C` | giá khuyến mãi, hủy, từ chối, lỗi |
| Lá dứa | `#1B7F52` | thành công, đã giao, đang mở |
| Mực | `#14213D` | chữ chính |
| Sứ | `#F3F5F9` | nền trang; thẻ và phiếu nền trắng `#FFFFFF` |

Chữ phụ `#566079`, đường viền `#DCE1EC`, nền nhấn nhẹ nghệ `#FFF3C4`, nền nhấn nhẹ lam `#E6EBF9`. Mọi cặp chữ và nền đạt tương phản 4.5:1 trở lên.

### Chữ

- **Bricolage Grotesque** (biến thiên, có tập ký tự tiếng Việt) cho tiêu đề và con số lớn: có cá tính, không phải font mặc định.
- **Be Vietnam Pro** cho nội dung và giao diện: thiết kế riêng cho dấu tiếng Việt, đọc rõ ở cỡ nhỏ.
- Thang chữ: 13 / 14 / 16 (nội dung) / 18 / 22 / 28 / 36 / 48. Dòng không dài quá 70 ký tự. Số tiền dùng `tabular-nums`.

### Bố cục

- Cổng khách: ưu tiên điện thoại. Trang chủ căn trái, một dòng tiêu đề lớn, ô tìm kiếm ngay bên dưới, hàng loại món, lưới quán. Trang quán: ảnh bìa, thanh danh mục dính trên cùng, thực đơn bên trái, phiếu order (giỏ hàng) dính bên phải trên máy tính, thanh giỏ hàng cố định phía dưới trên điện thoại.
- Cổng quán, shipper, quản trị: thanh điều hướng trái (máy tính) hoặc ngăn kéo (điện thoại). Cổng shipper dùng nút lớn, mỗi thẻ đơn chỉ có một hành động tiếp theo.
- Thang bo góc: 8 (ô nhập, chip), 14 (thẻ, phiếu), tròn hẳn (chip, avatar). Một cặp nút: nút nền lam (hành động thường) và nút nền nghệ (hành động chính tạo tiền).

### Điểm nhấn duy nhất: phiếu order

Quán ăn vỉa hè ghi món vào tập phiếu giấy. Giỏ hàng, tóm tắt thanh toán, xác nhận đơn và theo dõi đơn đều dùng một thành phần `Ticket`: mép răng cưa, đường kẻ nét đứt, số tiền căn phải bằng chữ số đều nét. Những phần còn lại giữ yên tĩnh.

### Hình ảnh món

Không có ảnh chụp thật, nên mỗi món và quán dùng minh họa SVG sinh bằng mã (`DishArt`): tô bát, đĩa, ly nhìn từ trên xuống, viền lam kiểu gốm sứ, nền nhạt theo loại món. Khi có ảnh thật, thêm đường dẫn vào cột `image_url`, giao diện tự dùng ảnh.

### Chuyển động

- Một lần khi vào trang chủ: tiêu đề, ô tìm kiếm, loại món hiện lần lượt trong dưới 600 ms.
- Thẻ quán nhấc lên 2 px khi rê chuột. Thanh trạng thái đơn chạy tới bước mới khi có cập nhật.
- Không hiệu ứng hiện dần khi cuộn. Tôn trọng `prefers-reduced-motion`.

### Giọng chữ

Câu ngắn, động từ rõ: "Thêm vào giỏ", "Đặt hàng", "Xác nhận đơn". Lỗi nói rõ chuyện gì xảy ra và cách sửa. Một hành động giữ một tên xuyên suốt (nút "Hủy đơn" cho ra thông báo "Đã hủy đơn").

## 3. Rà soát kế hoạch so với mặc định

Hướng đi đầu tiên theo công cụ tra cứu của UI/UX Pro Max là đỏ tươi và vàng, chữ serif (Playfair Display), kiểu khối rực rỡ: đúng loại thiết kế mà app đồ ăn nào cũng có. Nhóm đã đổi:

- Đỏ và serif đổi thành lam sứ, nghệ và Bricolage Grotesque, vì gốm lam là chất liệu có thật của bát đĩa Việt Nam và tách app khỏi các app giao đồ ăn đang dùng đỏ cam xanh lá.
- Bộ thẻ SaaS (mọi thứ là thẻ bo góc, bóng giống nhau) đổi thành ảnh minh họa chiếm chỗ lớn trên thẻ quán, còn khung "giấy" chỉ dùng cho phiếu order, nên nó thành điểm nhớ.
- Không dùng nhãn viết hoa toàn bộ phía trên tiêu đề, không đánh số 01/02/03, không gradient trang trí.

## 4. Kiến trúc

```
apps/
  api/   Node 22 + Express + SQLite (better-sqlite3), TypeScript chạy bằng tsx
  web/   React 19 + Vite + MUI 9 (+ MUI X DataGrid, Charts) + TanStack Query + React Router
docs/    thiết kế, API, truy vết yêu cầu, mẫu thiết kế
```

### Design pattern đã dùng

| Mẫu | Nơi dùng | Lý do |
|---|---|---|
| Layered (route, service, repository) | `apps/api/src` | tách HTTP, nghiệp vụ, truy vấn SQL |
| Singleton | `db/connection.ts` | một kết nối SQLite cho cả tiến trình |
| Repository | `repositories/*` | một chỗ duy nhất chứa SQL |
| State | `domain/orderStateMachine.ts` | các trạng thái đơn, ai được chuyển và quy tắc BR07, BR08, BR09 |
| Strategy | `domain/promotions`, `domain/payment`, `domain/pricing` | kiểu giảm giá (phần trăm, số tiền, miễn phí giao), cách thanh toán (COD, trực tuyến), cách tính phí giao |
| Factory | `domain/payment/index.ts` | tạo đúng chiến lược thanh toán theo tên |
| Adapter | `domain/payment/mockGateway.ts` | che cổng thanh toán giả lập sau một giao diện chung, thay cổng thật không đổi nghiệp vụ |
| Observer | `events/eventBus.ts` | đổi trạng thái đơn phát sự kiện; nhật ký (NFR08) và SSE cùng lắng nghe |
| Chain of Responsibility | `middleware/*` | xác thực, phân quyền, kiểm tra dữ liệu, xử lý lỗi |
| Facade | `web/src/api/client.ts` | một lớp gọi API duy nhất cho giao diện |
| Provider / Context | `AuthProvider`, `CartProvider`, `LocationProvider` | trạng thái dùng chung |
| Strategy (giao diện) | `StatusChip`, bảng trạng thái đơn | trạng thái nào hiện nhãn, màu, mô tả nào |
| Container / Presentational | `features/*` | trang lấy dữ liệu, thành phần chỉ hiển thị |
