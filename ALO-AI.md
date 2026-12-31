# Đói Thì Alo · Trợ lý chọn món

Bản tích hợp từ Trutwing/doi-thi-alo, commit ed757dd. Giải nén vào thư mục riêng. Dùng Node.js 22.13 trở lên. Tại thư mục chứa package.json ở cấp ngoài cùng, chạy

```sh
npm ci
npm start
```

Mở http://localhost:4000 và đăng nhập bằng khach2@doithialo.vn với mật khẩu mẫu Alo@12345. Chờ tải địa chỉ mặc định ở Quận 8. Bấm Alo AI ở góc dưới bên phải. Nếu quán đóng cửa, thử lại vào giờ trưa hoặc dùng TIME_SHIFT_HOURS trong apps/api/.env để dịch đồng hồ khi trình diễn. Ví dụ lúc 23 giờ Việt Nam, đặt TIME_SHIFT_HOURS=-11 và khởi động lại để mô phỏng 12 giờ. Xóa dòng này sau buổi demo.

## Kịch bản thử

1. Nhập “Cơm tấm dưới 50k”. Kiểm tra quán và giá mỗi phần, chưa gồm phí giao.
2. Nhập “Có món rẻ hơn không?” để so với món đầu tiên.
3. Nhập “Thêm 2 phần món đầu” hoặc nhấn +. Bấm Giỏ để xem. Alo không tự gửi đơn. Đổi quán cần xác nhận thay giỏ.
4. Chọn “Đơn gần nhất” hoặc “Mã giảm giá”. Mã được nhập ở bước thanh toán theo quy trình gốc.
5. Thử “Bún bò” vào buổi trưa. Quán đã đóng hoặc ngoài bán kính sẽ không được gợi ý.

## Bật Gemini tùy chọn

Tạo file văn bản apps/api/.env (không có đuôi .txt). Điền khóa riêng lấy từ https://aistudio.google.com/apikey và tên mô hình hỗ trợ generateContent mà tài khoản có quyền dùng. Ví dụ

```dotenv
GEMINI_API_KEY=thay_bang_khoa_rieng
GEMINI_MODEL=gemini-3.5-flash
```

Khởi động lại npm start rồi bật công tắc Gemini trong chat. Không đưa khóa vào Git, mã giao diện hoặc tin nhắn. Yêu cầu gửi đến Google có thể phát sinh chi phí. Tắt công tắc để dùng bộ lọc nội bộ. Thay đổi công tắc sẽ xóa câu tìm kiếm trước khỏi ngữ cảnh gửi đi.

- SQLite lọc món theo từ khóa (khớp nguyên từ và đúng dấu, nên "phô mai" không bị hiểu là phở), ngân sách từng phần và khu vực. Từ chưa hiểu được báo lại cho khách thay vì đoán món. Tìm quán gần luôn xử lý nội bộ.
- Gemini chỉ xếp hạng các ID từ tối đa 100 món hợp lệ. Yêu cầu gồm câu tìm món, câu trước nếu hỏi rẻ hơn, ID món, tên món, giá và tên quán. Không nhập thông tin cá nhân. Ứng dụng không tự gửi địa chỉ, hồ sơ hoặc đơn hàng cho Google.
- Dự phòng dùng kết quả nội bộ khi thiếu khóa, không gọi được Gemini, phản hồi sai, quá 8 giây hoặc yêu cầu không đủ điều kiện gửi đi. Không phải mọi câu tự do đều được hiểu. Chat chỉ nhớ kết quả gần nhất trong phiên giao diện, không lưu lịch sử vào SQLite.

## Kiểm tra và phạm vi

Chạy npm test, npm run typecheck và npm run build. Bài kiểm thử Gemini dùng phản hồi mô phỏng. Muốn xác minh kết nối thật, bật Gemini, nhập “Cơm tấm dưới 50k” lúc quán đang mở và kiểm tra nhãn Gemini trên kết quả.

POST /api/alo chỉ dành cho khách hàng đăng nhập, giới hạn 15 lượt mỗi phút theo tài khoản trong từng tiến trình. File apps/api/src/services/alo.ts lọc và xếp hạng món. Giao diện apps/web/src/features/customer/AloChat.tsx dùng API danh mục, đơn hàng và CartProvider hiện có. Cửa sổ chat đổi theo công tắc VI/EN của ứng dụng, ẩn trên trang thanh toán. Câu gõ tự do hiện chỉ hiểu tiếng Việt, các nút gợi ý dùng được ở cả hai ngôn ngữ. Dùng dữ liệu mẫu để chạy trên máy cá nhân. Trước khi đưa lên mạng cần thay khóa JWT mặc định, bỏ tài khoản mẫu và cấu hình bảo mật máy chủ.
