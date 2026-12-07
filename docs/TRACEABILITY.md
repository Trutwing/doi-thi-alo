# Truy vết yêu cầu

Mỗi chức năng (FR), quy tắc (BR) và yêu cầu phi chức năng (NFR) của báo cáo nằm ở màn hình nào, gọi endpoint nào và được kiểm thử ở đâu. Tên màn hình là đường dẫn trong ứng dụng. Cột kiểm thử là tên nhóm bài trong `apps/api/test` (chạy bằng `npm test`).

## Chức năng (FR)

| Mã | Chức năng | Màn hình | Endpoint chính | Kiểm thử |
|---|---|---|---|---|
| FR01 | Đăng ký tài khoản | `/dang-ky` | `POST /auth/register` | accounts |
| FR02 | Đăng nhập, đăng xuất | `/dang-nhap`, menu người dùng | `POST /auth/login`, `/auth/logout`, `GET /auth/session` | accounts |
| FR03 | Hồ sơ, mật khẩu, địa chỉ | `/tai-khoan` (ba mục: Thông tin, Địa chỉ, Mật khẩu) | `PATCH /me`, `POST /me/password`, `/me/addresses` | accounts |
| FR04 | Tìm quán, món | `/` (ô tìm), `/tim-kiem` | `GET /restaurants` | catalog |
| FR05 | Xem thực đơn | `/quan/:id` | `GET /restaurants/:id`, `/restaurants/:id/reviews` | catalog |
| FR06 | Giỏ hàng | ngăn giỏ hàng, `/quan/:id`, `/dat-hang` | `POST /orders/quote` (giỏ nằm ở trình duyệt) | orders |
| FR07 | Đặt hàng | `/dat-hang` | `POST /orders` | orders |
| FR08 | Mã khuyến mãi | `/` (danh sách mã), `/dat-hang` | `GET /promotions/active`, `POST /orders/quote` | orders |
| FR09 | Thanh toán | `/dat-hang`, hộp thoại thanh toán ở `/don-hang/:id` | `POST /orders/:id/pay-simulate` | orders |
| FR10 | Theo dõi đơn | `/don-hang/:id` (cập nhật trực tiếp) | `GET /orders/:id`, `GET /events` (SSE) | orders (SSE) |
| FR11 | Lịch sử đơn | `/don-hang` | `GET /orders` | orders |
| FR12 | Hủy đơn | `/don-hang/:id` | `POST /orders/:id/actions/cancel` | orders (BR08) |
| FR13 | Đánh giá | `/don-hang/:id` | `POST /orders/:id/review` | orders (BR12) |
| FR14 | Đăng ký quán | `/dang-ky-quan` | `POST /auth/register-restaurant` | accounts |
| FR15 | Thông tin quán, mở/đóng | `/quan-ly/cua-hang` | `GET`, `PATCH /restaurant/me` | catalog |
| FR16 | Thực đơn | `/quan-ly/thuc-don` | `/restaurant/categories`, `/restaurant/dishes` | catalog |
| FR17 | Xác nhận, từ chối đơn | `/quan-ly` (bảng đơn), `/quan-ly/don/:id` | `POST /orders/:id/actions/{confirm,reject}` | orders |
| FR18 | Chuẩn bị đơn | `/quan-ly` | `.../actions/{prepare,ready}` | orders |
| FR19 | Doanh thu quán | `/quan-ly/thong-ke` | `GET /restaurant/stats` | reports |
| FR20 | Xem và nhận đơn giao | `/giao-hang/don-moi` | `GET /shipper/pool`, `.../actions/accept` | orders |
| FR21 | Cập nhật giao hàng | `/giao-hang` | `.../actions/pickup` | orders |
| FR22 | Kết quả giao | `/giao-hang`, `/giao-hang/lich-su` | `.../actions/{deliver,fail}`, `GET /shipper/summary` | orders, reports |
| FR23 | Quản lý tài khoản | `/quan-tri/tai-khoan` | `/admin/users` | accounts |
| FR24 | Duyệt quán | `/quan-tri/quan-an` | `/admin/restaurants/:id/{approve,reject,suspend}` | catalog |
| FR25 | Khuyến mãi | `/quan-tri/khuyen-mai` | `/admin/promotions` | catalog |
| FR26 | Phân công shipper | `/quan-tri/don-hang/:id` | `.../actions/{assign,unassign}`, `GET /admin/shippers` | orders |
| FR27 | Giám sát đơn | `/quan-tri/don-hang` | `GET /orders` (admin thấy tất cả), `.../actions/cancel` | orders |
| FR28 | Thống kê, báo cáo | `/quan-tri` | `GET /admin/stats`, `GET /admin/export/orders.csv` | reports |

## Quy tắc nghiệp vụ (BR)

| Mã | Chặn ở đâu (máy chủ) | Người dùng thấy gì |
|---|---|---|
| BR01 | middleware `requireRole` | khách vãng lai xem được quán, bấm đặt thì chuyển sang đăng nhập |
| BR02 | truy vấn quán chỉ lấy `approved` | quán chưa duyệt không hiện trong tìm kiếm, trang quán trả 404 |
| BR03 | `orderService.quote` | hộp thoại "giỏ đang có món của quán khác", chọn xóa giỏ cũ hoặc ở lại |
| BR04 | `orderService.quote` (món hết, quán đóng, ngoài bán kính) | thẻ quán "Đã đóng", nút Thêm bị khóa kèm lý do |
| BR05 | Strategy khuyến mãi | thông báo lý do mã không dùng được, ô nhập mã ở bước đặt hàng |
| BR06 | `PaymentGateway` (Adapter) và máy trạng thái | đơn online ở `pending_payment`, đếm ngược 15 phút để thanh toán |
| BR07 | công việc nền quét mỗi 30 giây (`jobs/scheduler.ts` gọi `orderService.runExpiry`) | đồng hồ đếm ngược 10 phút trên thẻ đơn của quán |
| BR08, BR09, BR10 | máy trạng thái `allowedActions` | nút hành động chỉ hiện khi hợp lệ; nhận quá 3 đơn thì báo lỗi |
| BR11 | bảng `order_items` giữ giá lúc đặt | đơn cũ giữ giá cũ |
| BR12 | `orderService.reviewOrder` | nút Đánh giá chỉ hiện ở đơn đã giao, một lần |
| BR13 | Strategy phí giao theo khoảng cách | phí hiện trong phiếu order trước khi bấm đặt |
| BR14 | hoàn tiền khi hủy hoặc từ chối đơn đã trả online | dòng "đã hoàn tiền" trên trang đơn |
| BR15 | ràng buộc `unique` và kiểm tra trước khi ghi | lỗi ngay dưới ô email hoặc số điện thoại |
| BR16 | kiểm tra trùng không phân biệt hoa thường | lỗi dưới ô Mã; mã đã gắn với đơn thì không xóa được, chỉ tắt |
| BR17 | kiểm tra không phân biệt hoa thường và dấu | lỗi dưới ô tên danh mục hoặc tên món |

## Phi chức năng (NFR)

| Mã | Cách đáp ứng | Mức đã kiểm tra |
|---|---|---|
| NFR01, NFR02 | SQLite có chỉ mục, báo giá và đặt hàng tính một lượt | chưa đo bài bản; bản chạy máy cá nhân phản hồi gần như tức thời |
| NFR03 | bcrypt, cookie httpOnly, JWT | bài kiểm thử accounts |
| NFR04 | `requireRole` và lọc theo chủ sở hữu ở lớp service | bài kiểm thử accounts, orders |
| NFR05 | che điện thoại và địa chỉ chi tiết theo vai trò và trạng thái đơn | bài kiểm thử orders |
| NFR06 | bố cục co giãn, bảng chuyển thành danh sách thẻ trên điện thoại | xem bằng Chromium ở 1440 px và 390 px, không cuộn ngang; chưa thử Safari, Edge thật |
| NFR07 | thông báo kết quả cho mọi thao tác, lỗi hiện ngay ô liên quan; giỏ, đặt hàng, thanh toán gói trong 3 màn hình | chạy tay cả luồng; axe-core 0 lỗi trên 26 màn hình, hai kích thước |
| NFR08 | bảng `order_events` (thời điểm, người làm) và nhật ký thao tác quản trị | bài kiểm thử orders, reports |
| NFR09 | `npm run backup`, giữ 7 bản; tự chạy mỗi ngày khi máy chủ đang bật | bài kiểm thử reports |

## Mẫu thiết kế và nơi dùng

| Mẫu | Nơi dùng |
|---|---|
| Singleton | kết nối CSDL (`db/connection.ts`) |
| Repository | `apps/api/src/repositories/*` |
| Service layer | `apps/api/src/services/*` |
| State | `domain/orderStateMachine.ts`, `allowedActions` |
| Strategy | khuyến mãi, phí giao, cổng thanh toán |
| Factory | tạo đơn từ yêu cầu đặt hàng |
| Adapter | `PaymentGateway` và `mockGateway` |
| Observer | `EventBus`: ghi nhật ký và đẩy sự kiện SSE sau khi giao dịch xong |
| Chain of Responsibility | chuỗi middleware Express |
| Facade | đối tượng `api.*` ở giao diện |
| Provider | Auth, Cart, Location, Live, Toast |
