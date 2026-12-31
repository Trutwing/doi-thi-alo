// Hợp đồng dữ liệu giữa API và giao diện. Mọi tiền là số nguyên VND, mọi thời gian là ISO 8601 UTC.

export type Role = 'customer' | 'restaurant' | 'shipper' | 'admin'

/** Loại món. Dùng chung cho nhóm món của quán (cuisine) và cho hình minh họa DishArt. */
export type ArtKind = 'rice' | 'noodle' | 'bread' | 'grill' | 'snack' | 'drink' | 'dessert' | 'veg'

export type OrderStatus =
  | 'pending_payment' // chờ thanh toán online (chưa tới quán, BR06)
  | 'placed' // chờ quán xác nhận (BR07: 10 phút)
  | 'confirmed' // quán đã nhận đơn
  | 'preparing' // đang làm món
  | 'ready' // món xong, chờ shipper lấy
  | 'delivering' // shipper đang giao
  | 'delivered' // đã giao
  | 'delivery_failed' // giao không thành công
  | 'cancelled' // đã hủy
  | 'rejected' // quán từ chối

export type OrderAction =
  | 'cancel' // khách (BR08) hoặc admin
  | 'confirm' | 'reject' | 'prepare' | 'ready' // quán
  | 'accept' | 'release' | 'pickup' | 'deliver' | 'fail' // shipper
  | 'assign' | 'unassign' // admin

export type PaymentMethod = 'cod' | 'online'
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded'
export type RestaurantStatus = 'pending' | 'approved' | 'rejected' | 'suspended'
export type PromoType = 'percent' | 'amount' | 'freeship'

export type ErrorCode =
  | 'VALIDATION' | 'UNAUTHENTICATED' | 'FORBIDDEN' | 'NOT_FOUND' | 'CONFLICT' | 'BUSINESS_RULE' | 'RATE_LIMITED' | 'INTERNAL'

export type BusinessRuleId =
  | 'BR01' | 'BR02' | 'BR03' | 'BR04' | 'BR05' | 'BR06' | 'BR07' | 'BR08' | 'BR09' | 'BR10'
  | 'BR11' | 'BR12' | 'BR13' | 'BR14' | 'BR15' | 'BR16' | 'BR17'

export interface ApiErrorBody {
  error: {
    code: ErrorCode
    message: string // tiếng Việt, hiển thị thẳng cho người dùng
    rule?: BusinessRuleId
    fields?: Record<string, string> // lỗi theo từng ô nhập
  }
}

export interface Paged<T> { items: T[]; total: number; page: number; pageSize: number }

// ---------- Tài khoản ----------
export interface User {
  id: number
  name: string
  email: string
  phone: string
  role: Role
  isLocked: boolean
  createdAt: string
  restaurantId: number | null // chủ quán thì có
}

export interface Area { id: number; name: string; lat: number; lng: number }

export interface Address {
  id: number
  label: string // "Nhà", "Công ty"
  recipientName: string
  phone: string
  street: string
  areaId: number
  areaName: string
  isDefault: boolean
}

// ---------- Quán và thực đơn ----------
export interface Cuisine { key: ArtKind; label: string }

export interface Dish {
  id: number
  categoryId: number
  name: string
  description: string
  price: number
  isAvailable: boolean
  artKind: ArtKind
  artSeed: number
  rating: number | null
  ratingCount: number
}

export interface MenuCategory { id: number; name: string; sortOrder: number; dishes: Dish[] }

export interface RestaurantCard {
  id: number
  name: string
  description: string
  cuisine: ArtKind
  areaId: number
  areaName: string
  street: string
  rating: number | null
  ratingCount: number
  isOpenNow: boolean
  openTime: string // "HH:MM"
  closeTime: string
  prepMinutes: number
  deliveryRadiusKm: number
  artSeed: number
  // chỉ có khi truyền deliverAreaId
  distanceKm: number | null
  deliveryFee: number | null
  deliverable: boolean | null
  // chỉ có khi tìm theo từ khóa trùng tên món
  matchedDishes?: { id: number; name: string; price: number }[]
}

export interface RestaurantDetail extends RestaurantCard {
  phone: string
  menu: MenuCategory[]
  ratingDistribution: Record<'1' | '2' | '3' | '4' | '5', number>
}

/** Góc nhìn của chủ quán và admin: có trạng thái duyệt. */
export interface RestaurantManage {
  id: number
  name: string
  description: string
  cuisine: ArtKind
  areaId: number
  areaName: string
  street: string
  phone: string
  openTime: string
  closeTime: string
  isOpen: boolean // công tắc mở/đóng thủ công
  deliveryRadiusKm: number
  prepMinutes: number
  artSeed: number
  status: RestaurantStatus
  rejectReason: string | null
  owner: { id: number; name: string; email: string; phone: string }
  createdAt: string
}

export interface ReviewDto {
  id: number
  orderId: number
  rating: number // 1..5, đánh giá quán
  comment: string | null
  customerName: string // đã che bớt: "Nguyễn T."
  dishRatings: { dishId: number; dishName: string; rating: number }[]
  createdAt: string
}

// ---------- Giỏ hàng, báo giá, đơn ----------
export interface CartItemInput { dishId: number; quantity: number; note?: string }

export interface QuoteRequest {
  restaurantId: number
  items: CartItemInput[]
  addressId?: number
  areaId?: number // dùng khi chưa chọn địa chỉ đã lưu
  promoCode?: string
}

export interface PromoInfo { code: string; type: PromoType; value: number; description: string; discount: number }

export interface QuoteResponse {
  restaurantId: number
  items: OrderItemDto[]
  subtotal: number
  distanceKm: number
  deliveryFee: number
  discount: number
  total: number
  promo: PromoInfo | null
}

export interface CreateOrderRequest {
  restaurantId: number
  items: CartItemInput[]
  addressId: number
  paymentMethod: PaymentMethod
  promoCode?: string
  note?: string
}

export interface OrderItemDto {
  dishId: number | null
  name: string
  unitPrice: number
  quantity: number
  note: string | null
  lineTotal: number
}

export interface OrderTimelineEntry {
  status: OrderStatus
  at: string
  actorRole: Role | 'system'
  actorName: string | null
  note: string | null
}

export interface OrderDto {
  id: number
  code: string // "DTA-000123"
  status: OrderStatus
  /** phone chỉ có khi người xem là chính khách, quán của đơn, shipper đang nhận đơn, hoặc admin (NFR05) */
  customer: { id: number; name: string; phone: string | null }
  restaurant: { id: number; name: string; phone: string; street: string; areaName: string; artSeed: number }
  shipper: { id: number; name: string; phone: string | null } | null
  /** recipientName, phone, street theo cùng quy tắc NFR05 */
  delivery: { recipientName: string | null; phone: string | null; street: string | null; areaName: string; distanceKm: number }
  items: OrderItemDto[]
  subtotal: number
  deliveryFee: number
  discount: number
  total: number
  promoCode: string | null
  paymentMethod: PaymentMethod
  paymentStatus: PaymentStatus
  note: string | null
  cancelReason: string | null
  rejectReason: string | null
  failReason: string | null
  confirmDeadline: string | null // chỉ có khi status = placed
  createdAt: string
  updatedAt: string
  timeline: OrderTimelineEntry[]
  review: ReviewDto | null
  /** Những việc người đang xem được phép làm ở trạng thái hiện tại (kết quả của State machine). */
  allowedActions: OrderAction[]
  canReview: boolean
}

export interface OrderSummary {
  id: number
  code: string
  status: OrderStatus
  restaurantId: number
  restaurantName: string
  customerName: string
  shipperName: string | null
  areaName: string
  itemCount: number
  firstItemName: string
  total: number
  paymentMethod: PaymentMethod
  paymentStatus: PaymentStatus
  createdAt: string
  confirmDeadline: string | null
}

/** Đơn trong "chợ đơn" của shipper: chưa lộ số điện thoại và địa chỉ chi tiết của khách. */
export interface PoolOrder {
  id: number
  code: string
  status: OrderStatus // confirmed | preparing | ready
  restaurantName: string
  restaurantStreet: string
  restaurantAreaName: string
  deliveryAreaName: string
  distanceKm: number
  shipFee: number // = deliveryFee
  collectAmount: number // tiền mặt phải thu (COD = total, online = 0)
  itemCount: number
  createdAt: string
}

export interface ActionRequest { reason?: string; shipperId?: number }
export interface PayRequest { result: 'success' | 'failed' }
export interface ReviewRequest { rating: number; comment?: string; dishRatings?: { dishId: number; rating: number }[] }

export interface ShipperSummary { activeCount: number; maxActive: number; deliveredToday: number; earningsToday: number }

// ---------- Khuyến mãi ----------
export interface Promotion {
  id: number
  code: string // luôn viết hoa, duy nhất (BR16)
  description: string
  type: PromoType
  value: number // percent: 1..100, amount: VND, freeship: bỏ qua
  maxDiscount: number | null // trần giảm khi type = percent
  minOrder: number
  usageLimit: number | null
  usedCount: number
  startsAt: string
  expiresAt: string
  active: boolean
}
export type PromotionInput = Omit<Promotion, 'id' | 'usedCount'>
export type PublicPromotion = Pick<Promotion, 'code' | 'description' | 'type' | 'value' | 'maxDiscount' | 'minOrder' | 'expiresAt'>

// ---------- Thống kê ----------
export interface RestaurantStats {
  range: 'day' | 'month'
  date: string // YYYY-MM-DD, "month" lấy tháng chứa ngày này
  revenue: number // tổng tiền món của đơn đã giao, chưa gồm phí giao
  orderCount: number
  deliveredCount: number
  cancelledCount: number // cancelled + rejected
  avgOrderValue: number
  series: { label: string; revenue: number; orders: number }[] // theo giờ (day) hoặc theo ngày (month)
  topDishes: { dishId: number | null; name: string; quantity: number; revenue: number }[]
}

export interface AdminStats {
  from: string
  to: string
  totals: { revenue: number; orders: number; delivered: number; cancelled: number; restaurants: number; customers: number; shippers: number }
  byDay: { date: string; orders: number; revenue: number }[]
  byRestaurant: { restaurantId: number; name: string; orders: number; revenue: number; rating: number | null }[]
  byStatus: { status: OrderStatus; count: number }[]
  paymentSplit: { cod: number; online: number }
}

export interface AuditEntry { id: number; at: string; actorName: string | null; action: string; entity: string; entityId: number | null; detail: string | null }

export interface AdminUserRow extends User { orderCount: number }
export interface AdminShipperRow { id: number; name: string; phone: string; isLocked: boolean; activeCount: number; deliveredToday: number }

// ---------- Sự kiện thời gian thực (SSE /api/events) ----------
export type LiveEvent =
  | { type: 'order.created'; orderId: number; code: string } // quán và admin nhận
  | { type: 'order.updated'; orderId: number; code: string; status: OrderStatus; message: string } // khách, quán, shipper liên quan, admin
  | { type: 'order.available'; orderId: number; code: string } // shipper nhận khi có đơn vào chợ
  | { type: 'pool.changed' } // mọi shipper khi đơn đang nằm trong chợ đơn đổi trạng thái hoặc rời chợ (bị nhận, bị hủy)
  | { type: 'restaurant.updated'; restaurantId: number; status: RestaurantStatus } // chủ quán khi được duyệt/từ chối

export interface AloChoice {
  restaurant: { id: number; name: string }
  distanceKm: number
  dish: Dish
}
export interface AloReply {
  choices: AloChoice[]
  source: 'Gemini' | 'SQLite' | 'Dự phòng'
  message: string
  /** Từ trong câu hỏi mà Alo chưa hiểu nên bỏ qua, để giao diện báo cho khách. */
  ignored?: string[]
}
