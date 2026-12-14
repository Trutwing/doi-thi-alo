// Khung điều hướng, thông báo trực tiếp và các thành phần dùng chung (components/, layouts/, live/).
export const dict: Record<string, string> = {
  // PortalLayout
  'Bỏ qua điều hướng': 'Skip navigation',
  'Thanh bên': 'Sidebar',
  'Đang nhận đơn trực tiếp': 'Receiving orders live',
  'Mất kết nối trực tiếp': 'Live connection lost',
  'Đăng xuất': 'Log out',
  'Quản trị': 'Admin',
  'Quản lý quán': 'Restaurant manager',
  'Giao hàng': 'Delivery',

  // CustomerLayout
  'Bỏ qua thanh điều hướng': 'Skip navigation bar',
  'Tìm nhanh': 'Quick search',
  'Tìm món hoặc tên quán': 'Search dishes or restaurants',
  'Đăng nhập': 'Log in',
  'Đăng ký': 'Sign up',
  'Tài khoản của {{name}}': '{{name}}\'s account',
  'Đơn hàng của tôi': 'My orders',
  'Tài khoản': 'Account',
  'Vào trang làm việc': 'Go to workspace',
  'Đói Thì Alo, về trang chủ': 'Đói Thì Alo, back to home',
  'Mở quán': 'Open a restaurant',
  'Giỏ hàng, {{count}} món_one': 'Cart, {{count}} item',
  'Giỏ hàng, {{count}} món_other': 'Cart, {{count}} items',
  'Giỏ hàng, {{count}} món': 'Cart, {{count}} items',
  'Đồ án môn Phân tích thiết kế hệ thống thông tin, Đại học Công nghệ Sài Gòn (STU), 2026. Quán và món trong ứng dụng là dữ liệu mẫu.': 'Course project for Information Systems Analysis and Design, Saigon Technology University (STU), 2026. Restaurants and dishes in the app are sample data.',
  'Bạn có quán? Đăng ký bán hàng': 'Own a restaurant? Register to sell',
  'Điều hướng chính': 'Main navigation',
  'Trang chủ': 'Home',
  'Tìm kiếm': 'Search',
  'Đơn hàng': 'Orders',

  // Thông báo trực tiếp (live/LiveProvider)
  'Có đơn mới {{code}}. Mở đơn để xác nhận trong 10 phút.': 'New order {{code}}. Open it to confirm within 10 minutes.',
  'Có đơn mới {{code}} trong chợ đơn.': 'New order {{code}} in the order pool.',
  'Quán của bạn đã được duyệt. Khách đã thấy quán trên Đói Thì Alo.': 'Your restaurant has been approved. Customers can now see it on Đói Thì Alo.',
  'Trạng thái quán của bạn vừa thay đổi.': 'Your restaurant status has just changed.',
}
