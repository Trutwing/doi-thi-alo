# Chia khối lượng 10 tuần

Đây là cách chia khối lượng của sản phẩm cho nhóm hai người trong 10 tuần, để thấy sản phẩm đủ lớn cho một học kỳ. Mỗi tuần kết thúc bằng một thứ chạy được và chứng minh được (chạy thử hoặc bài kiểm thử), không để dồn đến cuối.

Ký hiệu: **T** là Đặng Hiếu Trung, **N** là Trần Đức Nhật. Phần ghi cả hai là phần ngồi làm cùng nhau. Đây là gợi ý chia việc, hãy đổi tên theo đúng thực tế của nhóm.

| Tuần | Mục tiêu | Việc chính | Chứng minh |
|---|---|---|---|
| 1 | Nền móng | Dựng monorepo, cấu hình TypeScript, thiết kế CSDL từ ERD của báo cáo. Chốt hợp đồng API và kiểu dùng chung `@dta/shared`. Chọn màu, chữ, mẫu "phiếu order" (cả hai) | `npm run dev` chạy hai tiến trình; schema và dữ liệu mẫu nạp được |
| 2 | Tài khoản | Đăng ký, đăng nhập, phân quyền theo vai trò, sổ địa chỉ, hồ sơ (FR01 đến FR03, BR01, BR15, NFR03, NFR04). Giao diện: khung trang, đăng nhập, đăng ký, tài khoản | bài kiểm thử accounts |
| 3 | Danh mục quán và món | Quán, danh mục, món, khu vực, tìm không phân biệt dấu, phí giao theo khoảng cách (FR04, FR05, BR02, BR13). Giao diện: trang chủ, tìm kiếm, trang quán | bài kiểm thử catalog; duyệt thử bằng trình duyệt |
| 4 | Giỏ hàng và báo giá | Giỏ hàng ở trình duyệt, báo giá tính ở máy chủ, khuyến mãi dạng Strategy (FR06, FR08, BR03 đến BR05, BR11). Giao diện: ngăn giỏ, bước đặt hàng | bài kiểm thử orders (BR03, BR04, BR05, BR11) |
| 5 | Vòng đời đơn | Máy trạng thái, đặt hàng, thanh toán giả lập qua Adapter, tự hủy quá hạn, hoàn tiền (FR07, FR09, BR06 đến BR10, BR14) | bài kiểm thử orders; chạy tay đặt COD và online |
| 6 | Cổng quán | Bảng đơn ba cột có đếm ngược, xác nhận, từ chối, làm món; quản lý thực đơn và thông tin quán (FR15 đến FR18, BR07, BR17) | quán nhận đơn thật từ khách |
| 7 | Cổng shipper và thời gian thực | Chợ đơn, nhận đơn, lấy món, giao xong hoặc không được; luồng SSE đẩy trạng thái cho khách, quán, shipper (FR10, FR20 đến FR22, NFR08) | chạy ba cửa sổ cùng lúc, trạng thái nhảy theo |
| 8 | Cổng quản trị | Duyệt quán, tài khoản, khuyến mãi, phân công shipper, giám sát đơn (FR23 đến FR27, BR16) | bài kiểm thử catalog, orders; chạy tay từng màn |
| 9 | Báo cáo và hoàn thiện | Doanh thu quán, thống kê hệ thống, xuất CSV, nhật ký thao tác, sao lưu hằng ngày (FR19, FR28, NFR09). Đánh giá quán (FR11 đến FR13, BR12) | bài kiểm thử reports |
| 10 | Chất lượng và bàn giao | Soát trợ năng bằng axe-core, bản điện thoại, câu chữ, sửa lỗi. Viết tài liệu, README, chạy thử bản build một tiến trình (NFR06, NFR07) | `npm test`, `npm run typecheck`, `npm start` đều qua |

## Cách chia việc

- **T:** hợp đồng API, lớp service và máy trạng thái, bảo mật và phân quyền, cổng khách và cổng quản trị.
- **N:** CSDL và dữ liệu mẫu, cổng quán và cổng shipper, báo cáo và thống kê, kiểm thử.
- **Cả hai:** thiết kế giao diện, đọc mã của nhau trước khi gộp, buổi chạy thử cuối mỗi tuần.

Phần việc có thể bớt nếu chậm tiến độ, theo thứ tự bỏ trước: xuất CSV, nhật ký thao tác, thống kê theo giờ, đánh giá từng món. Phần không bỏ được vì cả vòng đời đơn dựa vào: máy trạng thái, phân quyền, tính giá ở máy chủ.
