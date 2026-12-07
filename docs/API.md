# Hợp đồng API

Kiểu dữ liệu nằm trong `packages/shared/src/types.ts` (gói `@dta/shared`, dùng chung cho API và giao diện). Tài liệu này liệt kê endpoint.

## Quy ước

- Tiền tố `/api`, JSON camelCase. Tiền là số nguyên VND, thời gian là ISO 8601 UTC.
- Đăng nhập bằng cookie httpOnly `dta_token` (JWT, SameSite=Lax). Giao diện luôn gọi cùng nguồn gốc (Vite proxy `/api` khi chạy dev, Express phục vụ luôn bản build khi chạy thật).
- Lỗi: `{ error: { code, message, rule?, fields? } }`. Mã HTTP: 400 VALIDATION, 401 UNAUTHENTICATED, 403 FORBIDDEN, 404 NOT_FOUND, 409 CONFLICT, 422 BUSINESS_RULE, 429 RATE_LIMITED, 500 INTERNAL. `message` là tiếng Việt, người dùng đọc được. Lỗi vi phạm quy tắc nghiệp vụ có `rule` (BR01..BR17).
- Phân trang: `?page=1&pageSize=20` (tối đa 100) trả `Paged<T>`.
- Mật khẩu tối thiểu 8 ký tự, có chữ và số. Số điện thoại 10 số bắt đầu bằng 0. Email và số điện thoại là duy nhất (BR15).

## Xác thực và tài khoản

| Method | Đường dẫn | Vai trò | Ghi chú |
|---|---|---|---|
| POST | /auth/register | khách | `{name,email,phone,password}` tạo khách, đăng nhập luôn. FR01 |
| POST | /auth/register-restaurant | khách | `{name,email,phone,password,restaurant:{name,description,street,areaId,phone,cuisine,openTime,closeTime,deliveryRadiusKm,prepMinutes}}` tạo chủ quán và quán `pending`. FR14 |
| POST | /auth/login | | `{identifier,password}` identifier là email hoặc số điện thoại; tài khoản bị khóa thì 403; giới hạn 10 lần sai/15 phút. FR02 |
| POST | /auth/logout | | 204 |
| GET | /auth/me | đã đăng nhập | `{user}`, chưa đăng nhập thì 401 |
| GET | /auth/session | | `{user}` hoặc `{user:null}` (luôn 200). Giao diện dùng khi mở trang để biết đã đăng nhập chưa |
| PATCH | /me | đã đăng nhập | `{name?,email?,phone?}` FR03 |
| POST | /me/password | đã đăng nhập | `{currentPassword,newPassword}` 204 |
| GET/POST | /me/addresses | khách | sổ địa chỉ giao hàng. FR03 |
| PATCH/DELETE | /me/addresses/:id | khách | đặt mặc định bằng `isDefault:true` |

## Dữ liệu chung (không cần đăng nhập)

| Method | Đường dẫn | Ghi chú |
|---|---|---|
| GET | /areas | `Area[]` |
| GET | /cuisines | `Cuisine[]` |
| GET | /promotions/active | `PublicPromotion[]` khuyến mãi đang chạy |
| GET | /restaurants | query: `q, cuisine, areaId, deliverAreaId, openNow, sort(rating\|distance\|fee\|new), page, pageSize` trả `Paged<RestaurantCard>`. Chỉ quán `approved` (BR02). Có `deliverAreaId` thì điền `distanceKm, deliveryFee, deliverable` và quán ngoài bán kính xếp cuối. `q` không phân biệt dấu, khớp tên quán hoặc tên món (kèm `matchedDishes`). FR04 |
| GET | /restaurants/:id | `deliverAreaId?` trả `RestaurantDetail`; quán chưa duyệt thì 404, trừ chủ quán và admin. FR05 |
| GET | /restaurants/:id/reviews | `Paged<ReviewDto>` |

## Đặt hàng (khách)

| Method | Đường dẫn | Ghi chú |
|---|---|---|
| POST | /orders/quote | `QuoteRequest` trả `QuoteResponse`. Giỏ hàng nằm ở trình duyệt, máy chủ tính lại toàn bộ giá. Lỗi BR03, BR04, BR05. FR06, FR08, BR13 |
| POST | /orders | `CreateOrderRequest` trả `OrderDto` (201). Online thì trạng thái `pending_payment`, COD thì `placed` (confirmDeadline = +10 phút). Chụp lại giá và phí (BR11). FR07 |
| POST | /orders/:id/pay-simulate | `PayRequest`, chủ đơn, đơn đang `pending_payment`. `success` thì `placed`, `failed` thì giữ nguyên và `paymentStatus=failed` (thử lại được). FR09, BR06 |
| GET | /orders | khách: đơn của mình; quán: đơn của quán; shipper: đơn đã nhận; admin: tất cả. query `status` (danh sách cách nhau dấu phẩy hoặc `active`, `done`), `q`, `restaurantId`, `from`, `to`, `page`. Trả `Paged<OrderSummary>`. FR10, FR11, FR27 |
| GET | /orders/:id | `OrderDto` theo quyền sở hữu; trường điện thoại và địa chỉ chi tiết của khách theo NFR05 |
| POST | /orders/:id/actions/:action | body `ActionRequest`, trả `OrderDto` mới. `action` thuộc `OrderAction` |
| POST | /orders/:id/review | `ReviewRequest` trả `ReviewDto`; chỉ đơn `delivered` của mình, một lần. FR13, BR12 |

### Bảng chuyển trạng thái (State machine)

| Hành động | Ai | Từ | Sang | Quy tắc |
|---|---|---|---|---|
| cancel | khách của đơn | pending_payment, placed | cancelled | BR08; hoàn tiền nếu đã trả online (BR14) |
| cancel | admin | mọi trạng thái chưa kết thúc | cancelled | bắt buộc lý do; hoàn tiền nếu đã trả online |
| confirm | quán của đơn | placed | confirmed | |
| reject | quán của đơn | placed | rejected | bắt buộc lý do; hoàn tiền (BR14) |
| prepare | quán của đơn | confirmed | preparing | |
| ready | quán của đơn | preparing | ready | |
| accept | shipper | confirmed, preparing, ready (chưa có shipper) | giữ nguyên | gán shipper cho đơn; BR09, BR10 (tối đa 3 đơn đang chạy) |
| release | shipper đang giữ đơn | confirmed, preparing, ready | giữ nguyên | bỏ gán, đơn quay lại chợ đơn |
| pickup | shipper đang giữ đơn | ready | delivering | |
| deliver | shipper đang giữ đơn | delivering | delivered | COD: `paymentStatus` thành `paid` |
| fail | shipper đang giữ đơn | delivering | delivery_failed | bắt buộc lý do |
| assign | admin | confirmed, preparing, ready (chưa có shipper) | giữ nguyên | body `shipperId`; BR09, BR10 cho shipper được chọn. FR26 |
| unassign | admin | confirmed, preparing, ready (đã có shipper) | giữ nguyên | |
| (hệ thống) | | placed quá `confirmDeadline` | cancelled | BR07, lý do "Quán không xác nhận trong 10 phút"; hoàn tiền nếu đã trả |
| (hệ thống) | | pending_payment quá 15 phút | cancelled | "Hết hạn thanh toán" |

Mỗi lần đổi trạng thái hoặc gán shipper ghi một dòng vào `timeline` (thời gian, người làm, ghi chú) theo NFR08. `allowedActions` trong `OrderDto` là kết quả của bảng trên cho đúng người đang xem.

## Chủ quán (`restaurant`)

| Method | Đường dẫn | Ghi chú |
|---|---|---|
| GET | /restaurant/me | `RestaurantManage` (kể cả khi chờ duyệt) |
| PATCH | /restaurant/me | sửa thông tin, `isOpen`. FR15 |
| GET | /restaurant/menu | `MenuCategory[]` kể cả món đang ẩn/hết |
| POST/PATCH/DELETE | /restaurant/categories(/:id) | tên duy nhất trong quán (BR17); xóa khi còn món thì 422 |
| POST/PATCH/DELETE | /restaurant/dishes(/:id) | tên duy nhất trong danh mục (BR17); xóa mềm. FR16 |
| GET | /restaurant/stats | `range=day\|month&date=YYYY-MM-DD` trả `RestaurantStats`. FR19 |

Các hành động xử lý đơn (FR17, FR18) đi qua `/orders/:id/actions/...`.

## Shipper

| Method | Đường dẫn | Ghi chú |
|---|---|---|
| GET | /shipper/pool | `PoolOrder[]` đơn chưa ai nhận (BR09). FR20 |
| GET | /shipper/summary | `ShipperSummary` |

Nhận đơn, lấy món, giao xong, giao không được: `/orders/:id/actions/{accept,pickup,deliver,fail,release}`. FR20, FR21, FR22.

## Quản trị (`admin`)

| Method | Đường dẫn | Ghi chú |
|---|---|---|
| GET | /admin/users | `role, q, locked, page` trả `Paged<AdminUserRow>`. FR23 |
| POST | /admin/users | `{name,email,phone,password,role}` role thuộc customer, shipper, admin |
| PATCH | /admin/users/:id | `{name?,phone?,role?}`; không đổi vai trò của chính mình |
| POST | /admin/users/:id/lock, /unlock | không tự khóa mình |
| GET | /admin/restaurants | `status, q` trả `RestaurantManage[]`. FR24 |
| POST | /admin/restaurants/:id/approve, /reject, /suspend | reject và suspend cần `{reason}` |
| GET | /admin/shippers | `AdminShipperRow[]` (chọn shipper để phân công). FR26 |
| GET/POST | /admin/promotions | `Promotion[]`, `PromotionInput`; mã duy nhất không phân biệt hoa thường (BR16). FR25 |
| PATCH/DELETE | /admin/promotions/:id | xóa khi mã đã gắn với đơn (kể cả đơn đã hủy) thì 422, chỉ cho tắt |
| GET | /admin/stats | `from, to` (YYYY-MM-DD) trả `AdminStats`. FR28 |
| GET | /admin/export/orders.csv | `from, to` tải CSV |
| GET | /admin/audit | `Paged<AuditEntry>` |

## Thời gian thực

`GET /api/events` là luồng SSE (cần đăng nhập, dùng cookie). Mỗi sự kiện là một dòng `data:` chứa JSON `LiveEvent`; có dòng chú thích `: ping` mỗi 25 giây. Ai nhận sự kiện nào: khách nhận `order.updated` của đơn mình, quán nhận `order.created` và `order.updated` của quán, shipper nhận `order.available` và `order.updated` của đơn mình, admin nhận tất cả, chủ quán nhận thêm `restaurant.updated`.

## Tài khoản demo (mật khẩu chung `Alo@12345`)

`admin@doithialo.vn`, `khach1@doithialo.vn` đến `khach5@...`, `shipper1@...` đến `shipper4@...`, chủ quán `quan1@...` đến `quan12@...` (quan11 chờ duyệt, quan12 bị từ chối).

## Hình dạng phản hồi cần nhớ

- `POST /auth/*` và `PATCH /me` trả `{ user }`. Các endpoint `/admin/users` (tạo, sửa, khóa, mở khóa) trả thẳng `User`, không bọc.
- `POST /orders/:id/actions/:action`, `POST /orders`, `POST /orders/:id/pay-simulate` trả `OrderDto`. `GET /orders` trả `Paged<OrderSummary>` (bản rút gọn, không có timeline).
- DELETE, logout, đổi mật khẩu trả 204 không có thân.
