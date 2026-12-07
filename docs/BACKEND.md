# API: cấu trúc và quy ước

Node 22, Express 5, SQLite qua `node:sqlite` (có sẵn trong Node, không cần biên dịch gói gốc), zod 4 để kiểm tra dữ liệu vào, TypeScript chạy bằng `tsx`. Endpoint nằm ở [API.md](API.md), ở đây là cách mã được tổ chức và vì sao.

## Các lớp

```
src/
  server.ts          khởi động: đọc cấu hình, mở CSDL, nạp dữ liệu mẫu nếu trống, bật lịch tự hủy và sao lưu
  app.ts             dựng Express: middleware, các router, phục vụ bản build giao diện
  context.ts         Ctx: db, clock, config, bus, sse, gateway; tạo một lần rồi truyền xuống (tiêm phụ thuộc)
  routes/            HTTP: đọc request, kiểm tra bằng zod, gọi service, trả JSON. Không có nghiệp vụ.
  services/          nghiệp vụ: kiểm tra BR01..BR17, mở giao dịch, phát sự kiện
  domain/            logic thuần, không đụng CSDL: máy trạng thái đơn, tính giá, khuyến mãi, thanh toán, đồng hồ
  repositories/      SQL duy nhất của hệ thống, mỗi bảng một tệp
  events/            EventBus, bộ ghi nhật ký, SSE
  middleware/        xác thực, phân quyền, kiểm tra dữ liệu, xử lý lỗi
  jobs/              tự hủy đơn quá hạn (30 giây một lần), sao lưu mỗi ngày
  db/                kết nối, schema, dữ liệu mẫu
```

Chiều phụ thuộc đi một hướng: `routes → services → domain, repositories`. `domain` không biết CSDL, nên các quy tắc quan trọng kiểm thử được mà không cần dựng CSDL.

## Mẫu thiết kế và chỗ dùng

| Mẫu | Tệp | Làm gì |
|---|---|---|
| Singleton | `db/connection.ts` | một kết nối `DatabaseSync` cho cả tiến trình, bật `foreign_keys` và WAL |
| Repository | `repositories/*` | gom SQL; service không viết SQL |
| Service layer | `services/*` | một hàm một nghiệp vụ; giao dịch mở ở đây |
| State | `domain/orderStateMachine.ts` | bảng chuyển trạng thái: ai được làm gì, từ trạng thái nào. `allowedActions` của đơn sinh ra từ đây nên giao diện không tự suy ra |
| Strategy | `domain/promotions`, `domain/pricing`, `domain/payment` | ba kiểu giảm giá (phần trăm, số tiền, miễn phí giao), phí giao theo khoảng cách, cách thanh toán |
| Factory | `domain/payment/index.ts` | `paymentFor(method)` trả đúng chiến lược COD hoặc online |
| Adapter | `domain/payment/mockGateway.ts` | cổng thanh toán giả lập sau giao diện `PaymentGateway`; thay cổng thật thì viết bộ chuyển đổi mới, nghiệp vụ không đổi |
| Observer | `events/eventBus.ts` | service chỉ phát sự kiện nghiệp vụ; nhật ký và SSE tự đăng ký nghe |
| Chain of Responsibility | `app.ts`, `middleware/*` | `attachViewer → requireAuth/requireRole → validate → handler → errorHandler` |
| Dependency Injection | `context.ts` | `Ctx` chứa đồng hồ, cổng thanh toán, CSDL; test thay bằng bản giả |

### Sự kiện: hai thời điểm chạy

`EventBus` có hai giai đoạn, và khác biệt này là chỗ dễ sai nhất trong hệ thống:

- `inTransaction`: chạy ngay trong giao dịch đang mở. Dùng cho **nhật ký** (NFR08): đổi trạng thái và dòng nhật ký cùng commit hoặc cùng rollback, không có đơn đổi trạng thái mà thiếu nhật ký.
- `afterCommit`: chỉ chạy khi giao dịch đã commit. Dùng cho **SSE**: máy khách nhận sự kiện rồi tải lại đơn thì chắc chắn thấy dữ liệu mới. Nếu giao dịch rollback thì không ai nhận sự kiện nào.

### Đồng hồ

Mọi chỗ cần giờ đều lấy từ `ctx.clock`, không gọi `Date.now()`. Nhờ vậy test đẩy thời gian đi 10 phút để kiểm tra BR07 mà không phải chờ. `ShiftedClock` (biến `TIME_SHIFT_HOURS`) dùng đúng cơ chế này để demo ban đêm. Mọi phản hồi `/api` có header `X-Server-Time` để giao diện đếm ngược đúng theo giờ máy chủ.

## Quy tắc nghiệp vụ nằm ở đâu

| Quy tắc | Nơi thực thi |
|---|---|
| BR01 | `middleware/auth.ts` (`requireAuth`, `requireRole`) |
| BR02 | `repositories/restaurants.ts` (công khai chỉ lấy `approved`), `services/restaurantService.ts` |
| BR03, BR04, BR05, BR13 | `services/orderService.ts` (`quote`) gọi `domain/pricing`, `domain/promotions` |
| BR06, BR14 | `services/orderService.ts` (`createOrder`, `paySimulate`, hoàn tiền khi hủy hoặc từ chối) |
| BR07 | `jobs/scheduler.ts` gọi `runExpiry` |
| BR08, BR09, BR10 | `domain/orderStateMachine.ts` và `services/orderService.ts` (`applyAction`) |
| BR11 | `createOrder` chụp lại `unit_price`, phí giao, giảm giá vào `order_items` và `orders` |
| BR12 | `services/orderService.ts` (`reviewOrder`) |
| BR15 | chỉ mục duy nhất trên `users(email)`, `users(phone)` + kiểm tra trước ở `authService` để báo lỗi theo ô |
| BR16 | `services/promotionService.ts` + chỉ mục duy nhất không phân biệt hoa thường |
| BR17 | `services/menuService.ts` + chỉ mục duy nhất theo `name_key` (bỏ dấu, hạ chữ thường) |

Mỗi quy tắc đều có kiểm thử mang tên quy tắc đó, xem [TRACEABILITY.md](TRACEABILITY.md).

## Xóa mềm

Món và danh mục **không xóa hẳn**: đặt `deleted_at`. Lý do: `order_items` và `review_dishes` còn trỏ tới món cũ để đơn cũ giữ đúng tên và giá (BR11). Chỉ mục duy nhất của tên là chỉ mục từng phần (`where deleted_at is null`) nên quán xóa món rồi tạo lại cùng tên được.

## Bảo mật

- Mật khẩu băm bằng bcrypt (NFR03). Đăng nhập sai cùng một thông báo cho cả "sai mật khẩu" và "không có tài khoản", và vẫn tốn thời gian băm như nhau.
- JWT trong cookie `httpOnly`, `SameSite=Lax`. Tài khoản bị khóa có hiệu lực ngay, kể cả phiên đang mở: mỗi request đọc lại trạng thái người dùng.
- Giới hạn 10 lần đăng nhập sai mỗi 15 phút cho mỗi cặp (IP, tài khoản).
- Phân quyền theo vai trò ở middleware và theo quyền sở hữu ở service (quán chỉ thấy đơn của quán mình, shipper chỉ thấy đơn chờ và đơn của mình). Số điện thoại và địa chỉ chi tiết của khách chỉ trả cho người đang xử lý đơn (NFR05).
- SQL luôn dùng tham số. Dữ liệu vào đi qua zod; lỗi trả theo từng ô, bằng tiếng Việt.
- Header `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`. Thân JSON giới hạn 100 KB.

## Dữ liệu và sao lưu

- Tệp CSDL mặc định `apps/api/data/dta.db`. Schema ở `db/schema.ts`, tạo khi CSDL trống; **chưa có công cụ migration**. Đổi schema thì xóa CSDL và nạp lại dữ liệu mẫu (`npm run seed`).
- NFR09: `jobs/backup.ts` dùng `vacuum into` để sao lưu nhất quán mà không dừng hệ thống, mỗi ngày một bản, giữ 7 bản gần nhất ở `apps/api/data/backups`. Chạy tay bằng `npm run backup`.
- Dữ liệu mẫu (`db/seed.ts`) sinh quán, món, đơn ở mọi trạng thái, tính theo giờ hiện tại nên luôn có đơn "đang làm" và "đang giao" để demo.

## Kiểm thử

`npm test` chạy 46 bài bằng `node:test`, mỗi bài dựng ứng dụng thật trên CSDL trong bộ nhớ, gọi API qua HTTP và kiểm tra cả mã lỗi lẫn tên quy tắc (`rule: 'BR07'`). Bao phủ: tất cả BR01 đến BR17, phân quyền (NFR04, NFR05), nhật ký (NFR08), sao lưu (NFR09), SSE đúng người nhận, và các luồng đi sai thứ tự. Không có kiểm thử giao diện tự động: giao diện được kiểm bằng kịch bản trình duyệt chạy tay và quét axe-core.
