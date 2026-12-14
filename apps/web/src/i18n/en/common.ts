// Nhãn của hằng số dùng chung (packages/shared) và vài chuỗi gặp ở mọi cổng.
export const dict: Record<string, string> = {
  'Email': 'Email',
  // Khu vực
  'Quận 1': 'District 1',
  'Quận 3': 'District 3',
  'Quận 4': 'District 4',
  'Quận 5': 'District 5',
  'Quận 6': 'District 6',
  'Quận 7': 'District 7',
  'Quận 8': 'District 8',
  'Quận 10': 'District 10',
  'Phú Nhuận': 'Phu Nhuan',
  'Bình Thạnh': 'Binh Thanh',
  'Tân Bình': 'Tan Binh',
  'Gò Vấp': 'Go Vap',
  'TP. Thủ Đức': 'Thu Duc City',

  // Loại món
  'Cơm': 'Rice dishes',
  'Bún phở': 'Noodles',
  'Bánh mì': 'Banh mi',
  'Nướng': 'Grill',
  'Ăn vặt': 'Snacks',
  'Đồ uống': 'Drinks',
  'Tráng miệng': 'Desserts',
  'Món chay': 'Vegetarian',

  // Trạng thái đơn
  'Chờ thanh toán': 'Awaiting payment',
  'Chờ quán xác nhận': 'Waiting for restaurant',
  'Quán đã nhận đơn': 'Restaurant accepted',
  'Đang làm món': 'Preparing',
  'Món xong, chờ shipper': 'Ready, waiting for a driver',
  'Đang giao': 'On the way',
  'Đã giao': 'Delivered',
  'Giao không thành công': 'Delivery failed',
  'Đã hủy': 'Cancelled',
  'Quán từ chối': 'Declined by restaurant',

  // Tên nút hành động
  'Hủy đơn': 'Cancel order',
  'Xác nhận đơn': 'Confirm order',
  'Từ chối đơn': 'Decline order',
  'Bắt đầu làm': 'Start cooking',
  'Món đã xong': 'Food is ready',
  'Nhận đơn này': 'Take this order',
  'Trả đơn': 'Return order',
  'Đã lấy món': 'Picked up',
  'Đã giao xong': 'Delivered',
  'Giao không được': 'Could not deliver',
  'Phân công': 'Assign',
  'Bỏ phân công': 'Unassign',

  // Thông báo sau hành động
  'Đã hủy đơn': 'Order cancelled',
  'Đã xác nhận đơn': 'Order confirmed',
  'Đã từ chối đơn': 'Order declined',
  'Đã bắt đầu làm món': 'Started cooking',
  'Món đã xong, đang chờ shipper': 'Food is ready, waiting for a driver',
  'Bạn đã nhận đơn này': 'You took this order',
  'Đã trả đơn về chợ đơn': 'Order returned to the pool',
  'Đã lấy món, đi giao thôi': 'Picked up, off to deliver',
  'Đã ghi nhận giao không thành công': 'Delivery failure recorded',
  'Đã phân công shipper': 'Driver assigned',
  'Đã bỏ phân công shipper': 'Driver unassigned',

  // Vai trò, thanh toán, trạng thái quán, loại khuyến mãi
  'Khách hàng': 'Customer',
  'Chủ quán': 'Restaurant owner',
  'Shipper': 'Driver',
  'Quản trị': 'Admin',
  'Tiền mặt khi nhận': 'Cash on delivery',
  'Thanh toán online': 'Online payment',
  'Chờ duyệt': 'Pending review',
  'Đang hoạt động': 'Active',
  'Bị từ chối': 'Rejected',
  'Tạm ngưng': 'Suspended',
  'Giảm theo %': 'Percentage off',
  'Giảm số tiền': 'Amount off',
  'Miễn phí giao': 'Free delivery',

  // Thanh tiến trình của khách (lib/labels.ts)
  'Đã đặt': 'Placed',
  'Quán nhận đơn': 'Restaurant accepted',

  // Định dạng
  'Chưa có': 'None yet',
  'vừa xong': 'just now',

  // Lỗi chung của client/api
  'Không kết nối được máy chủ. Bạn kiểm tra mạng rồi thử lại nhé.': 'Cannot reach the server. Check your connection and try again.',
  'Có lỗi xảy ra. Bạn thử lại sau ít phút nhé.': 'Something went wrong. Please try again in a few minutes.',
}
