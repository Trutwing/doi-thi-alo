import type { Area, ArtKind, Cuisine, OrderAction, OrderStatus, PaymentMethod, PromoType, RestaurantStatus, Role } from './types'

export const CONFIRM_TIMEOUT_MIN = 10 // BR07
export const PAYMENT_TIMEOUT_MIN = 15
export const MAX_ACTIVE_DELIVERIES = 3 // BR10
export const DELIVERY_FEE = { baseKm: 2, baseFee: 15000, perKm: 5000 } as const // BR13

export const CUISINES: Cuisine[] = [
  { key: 'rice', label: 'Cơm' },
  { key: 'noodle', label: 'Bún phở' },
  { key: 'bread', label: 'Bánh mì' },
  { key: 'grill', label: 'Nướng' },
  { key: 'snack', label: 'Ăn vặt' },
  { key: 'drink', label: 'Đồ uống' },
  { key: 'dessert', label: 'Tráng miệng' },
  { key: 'veg', label: 'Món chay' },
]
export const ART_KINDS: ArtKind[] = CUISINES.map((c) => c.key)

/** Khu vực giao hàng. Khoảng cách tính từ tâm khu vực nên chỉ là ước lượng (bản thật sẽ dùng geocoding). */
export const AREAS: Area[] = [
  { id: 1, name: 'Quận 1', lat: 10.7769, lng: 106.7009 },
  { id: 2, name: 'Quận 3', lat: 10.7843, lng: 106.6844 },
  { id: 3, name: 'Quận 4', lat: 10.7578, lng: 106.7013 },
  { id: 4, name: 'Quận 5', lat: 10.754, lng: 106.6634 },
  { id: 5, name: 'Quận 6', lat: 10.7468, lng: 106.6352 },
  { id: 6, name: 'Quận 7', lat: 10.734, lng: 106.722 },
  { id: 7, name: 'Quận 8', lat: 10.7242, lng: 106.6287 },
  { id: 8, name: 'Quận 10', lat: 10.7746, lng: 106.6679 },
  { id: 9, name: 'Phú Nhuận', lat: 10.7992, lng: 106.6803 },
  { id: 10, name: 'Bình Thạnh', lat: 10.8106, lng: 106.7091 },
  { id: 11, name: 'Tân Bình', lat: 10.8014, lng: 106.6526 },
  { id: 12, name: 'Gò Vấp', lat: 10.8386, lng: 106.6652 },
  { id: 13, name: 'TP. Thủ Đức', lat: 10.8494, lng: 106.7537 },
]

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending_payment: 'Chờ thanh toán',
  placed: 'Chờ quán xác nhận',
  confirmed: 'Quán đã nhận đơn',
  preparing: 'Đang làm món',
  ready: 'Món xong, chờ shipper',
  delivering: 'Đang giao',
  delivered: 'Đã giao',
  delivery_failed: 'Giao không thành công',
  cancelled: 'Đã hủy',
  rejected: 'Quán từ chối',
}

export const ACTIVE_STATUSES: OrderStatus[] = ['placed', 'confirmed', 'preparing', 'ready', 'delivering']
/** Các trạng thái đơn còn chiếm chỗ của shipper (BR10). */
export const SHIPPER_BUSY_STATUSES: OrderStatus[] = ['confirmed', 'preparing', 'ready', 'delivering']
export const TERMINAL_STATUSES: OrderStatus[] = ['delivered', 'delivery_failed', 'cancelled', 'rejected']
/** Đơn nằm trong chợ đơn của shipper khi chưa có shipper (BR09). */
export const POOL_STATUSES: OrderStatus[] = ['confirmed', 'preparing', 'ready']

export const ORDER_ACTION_LABEL: Record<OrderAction, string> = {
  cancel: 'Hủy đơn',
  confirm: 'Xác nhận đơn',
  reject: 'Từ chối đơn',
  prepare: 'Bắt đầu làm',
  ready: 'Món đã xong',
  accept: 'Nhận đơn này',
  release: 'Trả đơn',
  pickup: 'Đã lấy món',
  deliver: 'Đã giao xong',
  fail: 'Giao không được',
  assign: 'Phân công',
  unassign: 'Bỏ phân công',
}
/** Câu báo sau khi hành động thành công (thông báo nhỏ), cùng từ với tên nút. */
export const ORDER_ACTION_DONE: Record<OrderAction, string> = {
  cancel: 'Đã hủy đơn',
  confirm: 'Đã xác nhận đơn',
  reject: 'Đã từ chối đơn',
  prepare: 'Đã bắt đầu làm món',
  ready: 'Món đã xong, đang chờ shipper',
  accept: 'Bạn đã nhận đơn này',
  release: 'Đã trả đơn về chợ đơn',
  pickup: 'Đã lấy món, đi giao thôi',
  deliver: 'Đã giao xong',
  fail: 'Đã ghi nhận giao không thành công',
  assign: 'Đã phân công shipper',
  unassign: 'Đã bỏ phân công shipper',
}
/** Các hành động bắt buộc nhập lý do. */
export const ACTIONS_NEED_REASON: OrderAction[] = ['reject', 'fail']

export const ROLE_LABEL: Record<Role, string> = { customer: 'Khách hàng', restaurant: 'Chủ quán', shipper: 'Shipper', admin: 'Quản trị' }
export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = { cod: 'Tiền mặt khi nhận', online: 'Thanh toán online' }
export const RESTAURANT_STATUS_LABEL: Record<RestaurantStatus, string> = {
  pending: 'Chờ duyệt', approved: 'Đang hoạt động', rejected: 'Bị từ chối', suspended: 'Tạm ngưng',
}
export const PROMO_TYPE_LABEL: Record<PromoType, string> = { percent: 'Giảm theo %', amount: 'Giảm số tiền', freeship: 'Miễn phí giao' }

export const DEMO_PASSWORD = 'Alo@12345'
