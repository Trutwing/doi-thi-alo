import type {
  ActionRequest, AdminShipperRow, AdminStats, AdminUserRow, Address, Area, ApiErrorBody, ArtKind, AuditEntry, CreateOrderRequest, Cuisine, Dish,
  MenuCategory, OrderAction, OrderDto, OrderSummary, Paged, PayRequest, PoolOrder, Promotion, PromotionInput, PublicPromotion, QuoteRequest, QuoteResponse,
  RestaurantCard, RestaurantDetail, RestaurantManage, RestaurantStats, RestaurantStatus, ReviewDto, ReviewRequest, Role, ShipperSummary, User,
} from '@dta/shared'
import { translateText } from '../i18n'
import { syncServerTime } from '../lib/serverTime'

/**
 * Lỗi từ máy chủ. Máy chủ luôn trả tiếng Việt; `message` và `fields` được dịch lúc đọc (không phải lúc tạo),
 * nên lỗi còn nằm trong bộ nhớ đệm của TanStack Query vẫn đổi ngôn ngữ theo người dùng.
 */
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public rule?: string, fields?: Record<string, string>) {
    super(message)
    Object.defineProperty(this, 'message', { get: () => translateText(message), enumerable: false, configurable: true })
    if (fields) {
      Object.defineProperty(this, 'fields', {
        get: () => Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, translateText(v)])),
        enumerable: true, configurable: true,
      })
    }
  }
  declare fields?: Record<string, string>
}

type Query = Record<string, string | number | boolean | undefined | null>
const qs = (q?: Query) => {
  if (!q) return ''
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== null && v !== '') p.set(k, String(v))
  const s = p.toString()
  return s ? `?${s}` : ''
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'NETWORK', 'Không kết nối được máy chủ. Bạn kiểm tra mạng rồi thử lại nhé.')
  }
  syncServerTime(res.headers.get('x-server-time'))
  if (res.status === 204) return undefined as T
  const text = await res.text()
  let data: unknown = null
  try { data = text ? JSON.parse(text) : null } catch { /* không phải JSON */ }
  if (!res.ok) {
    const e = (data as ApiErrorBody | null)?.error
    throw new ApiError(res.status, e?.code ?? 'INTERNAL', e?.message ?? 'Có lỗi xảy ra. Bạn thử lại sau ít phút nhé.', e?.rule, e?.fields)
  }
  return data as T
}
const get = <T>(p: string, q?: Query) => request<T>('GET', p + qs(q))
const post = <T>(p: string, b: unknown = {}) => request<T>('POST', p, b)
const patch = <T>(p: string, b: unknown) => request<T>('PATCH', p, b)
const del = <T>(p: string) => request<T>('DELETE', p)

export interface RestaurantQuery {
  q?: string; cuisine?: ArtKind; areaId?: number; deliverAreaId?: number; openNow?: boolean; sort?: 'rating' | 'distance' | 'fee' | 'new'; page?: number; pageSize?: number
}
export interface OrderQuery { status?: string; q?: string; restaurantId?: number; from?: string; to?: string; page?: number; pageSize?: number }
export interface AddressInput { label: string; recipientName: string; phone: string; street: string; areaId: number; isDefault?: boolean }
export interface DishInput { categoryId: number; name: string; description?: string; price: number; isAvailable?: boolean; artKind: ArtKind }
export interface RestaurantInput {
  name: string; description?: string; street: string; areaId: number; phone: string; cuisine: ArtKind; openTime: string; closeTime: string; deliveryRadiusKm: number; prepMinutes: number
}

// Mẫu Facade: giao diện chỉ gọi `api.*`, không nơi nào khác biết đường dẫn hay cách xử lý lỗi.
export const api = {
  alo: (b: { text: string; areaId: number; ai: boolean; previous?: string; below?: number }) => post<import("@dta/shared").AloReply>("/alo", b),
  auth: {
    me: () => get<{ user: User | null }>('/auth/session').then((r) => r.user),
    login: (identifier: string, password: string) => post<{ user: User }>('/auth/login', { identifier, password }).then((r) => r.user),
    register: (b: { name: string; email: string; phone: string; password: string }) => post<{ user: User }>('/auth/register', b).then((r) => r.user),
    registerRestaurant: (b: { name: string; email: string; phone: string; password: string; restaurant: RestaurantInput }) =>
      post<{ user: User }>('/auth/register-restaurant', b).then((r) => r.user),
    logout: () => post<void>('/auth/logout'),
  },
  me: {
    update: (b: { name?: string; email?: string; phone?: string }) => patch<{ user: User }>('/me', b).then((r) => r.user),
    changePassword: (currentPassword: string, newPassword: string) => post<void>('/me/password', { currentPassword, newPassword }),
    addresses: {
      list: () => get<Address[]>('/me/addresses'),
      create: (b: AddressInput) => post<Address>('/me/addresses', b),
      update: (id: number, b: Partial<AddressInput>) => patch<Address>(`/me/addresses/${id}`, b),
      remove: (id: number) => del<void>(`/me/addresses/${id}`),
    },
  },
  catalog: {
    areas: () => get<Area[]>('/areas'),
    cuisines: () => get<Cuisine[]>('/cuisines'),
    promotions: () => get<PublicPromotion[]>('/promotions/active'),
    restaurants: (q: RestaurantQuery) => get<Paged<RestaurantCard>>('/restaurants', q as Query),
    restaurant: (id: number, deliverAreaId?: number) => get<RestaurantDetail>(`/restaurants/${id}`, { deliverAreaId }),
    reviews: (id: number, page = 1) => get<Paged<ReviewDto>>(`/restaurants/${id}/reviews`, { page, pageSize: 10 }),
  },
  orders: {
    quote: (b: QuoteRequest) => post<QuoteResponse>('/orders/quote', b),
    create: (b: CreateOrderRequest) => post<OrderDto>('/orders', b),
    list: (q: OrderQuery) => get<Paged<OrderSummary>>('/orders', q as Query),
    get: (id: number) => get<OrderDto>(`/orders/${id}`),
    act: (id: number, action: OrderAction, b: ActionRequest = {}) => post<OrderDto>(`/orders/${id}/actions/${action}`, b),
    pay: (id: number, result: PayRequest['result']) => post<OrderDto>(`/orders/${id}/pay-simulate`, { result }),
    review: (id: number, b: ReviewRequest) => post<ReviewDto>(`/orders/${id}/review`, b),
  },
  restaurant: {
    me: () => get<RestaurantManage>('/restaurant/me'),
    update: (b: Partial<RestaurantInput> & { isOpen?: boolean }) => patch<RestaurantManage>('/restaurant/me', b),
    menu: () => get<MenuCategory[]>('/restaurant/menu'),
    createCategory: (name: string) => post<MenuCategory>('/restaurant/categories', { name }),
    updateCategory: (id: number, b: { name?: string; sortOrder?: number }) => patch<{ id: number; name: string; sortOrder: number }>(`/restaurant/categories/${id}`, b),
    deleteCategory: (id: number) => del<void>(`/restaurant/categories/${id}`),
    createDish: (b: DishInput) => post<Dish>('/restaurant/dishes', b),
    updateDish: (id: number, b: Partial<DishInput>) => patch<Dish>(`/restaurant/dishes/${id}`, b),
    deleteDish: (id: number) => del<void>(`/restaurant/dishes/${id}`),
    stats: (range: 'day' | 'month', date?: string) => get<RestaurantStats>('/restaurant/stats', { range, date }),
  },
  shipper: {
    pool: () => get<PoolOrder[]>('/shipper/pool'),
    summary: () => get<ShipperSummary>('/shipper/summary'),
  },
  admin: {
    users: (q: { role?: Role; q?: string; locked?: boolean; page?: number; pageSize?: number }) => get<Paged<AdminUserRow>>('/admin/users', q),
    createUser: (b: { name: string; email: string; phone: string; password: string; role: 'customer' | 'shipper' | 'admin' }) => post<User>('/admin/users', b),
    updateUser: (id: number, b: { name?: string; phone?: string; role?: 'customer' | 'shipper' | 'admin' }) => patch<User>(`/admin/users/${id}`, b),
    lockUser: (id: number) => post<User>(`/admin/users/${id}/lock`),
    unlockUser: (id: number) => post<User>(`/admin/users/${id}/unlock`),
    restaurants: (q: { status?: RestaurantStatus; q?: string }) => get<RestaurantManage[]>('/admin/restaurants', q),
    approve: (id: number) => post<RestaurantManage>(`/admin/restaurants/${id}/approve`),
    reject: (id: number, reason: string) => post<RestaurantManage>(`/admin/restaurants/${id}/reject`, { reason }),
    suspend: (id: number, reason: string) => post<RestaurantManage>(`/admin/restaurants/${id}/suspend`, { reason }),
    shippers: () => get<AdminShipperRow[]>('/admin/shippers'),
    promotions: () => get<Promotion[]>('/admin/promotions'),
    createPromotion: (b: PromotionInput) => post<Promotion>('/admin/promotions', b),
    updatePromotion: (id: number, b: PromotionInput) => patch<Promotion>(`/admin/promotions/${id}`, b),
    deletePromotion: (id: number) => del<void>(`/admin/promotions/${id}`),
    stats: (from?: string, to?: string) => get<AdminStats>('/admin/stats', { from, to }),
    audit: (page = 1) => get<Paged<AuditEntry>>('/admin/audit', { page, pageSize: 30 }),
    ordersCsvUrl: (from?: string, to?: string) => `/api/admin/export/orders.csv${qs({ from, to })}`,
  },
}

/** Khóa cache của TanStack Query, gom một chỗ để làm mới đúng phần cần làm mới. */
export const qk = {
  me: ['me'] as const,
  areas: ['areas'] as const,
  cuisines: ['cuisines'] as const,
  promotions: ['promotions'] as const,
  restaurants: (q: RestaurantQuery) => ['restaurants', q] as const,
  restaurant: (id: number, deliverAreaId?: number) => ['restaurant', id, deliverAreaId ?? null] as const,
  reviews: (id: number, page: number) => ['reviews', id, page] as const,
  addresses: ['addresses'] as const,
  orders: (q: OrderQuery) => ['orders', q] as const,
  order: (id: number) => ['order', id] as const,
  myRestaurant: ['my-restaurant'] as const,
  myMenu: ['my-menu'] as const,
  myStats: (range: string, date?: string) => ['my-stats', range, date ?? null] as const,
  pool: ['pool'] as const,
  shipperSummary: ['shipper-summary'] as const,
  adminUsers: (q: object) => ['admin-users', q] as const,
  adminRestaurants: (q: object) => ['admin-restaurants', q] as const,
  adminShippers: ['admin-shippers'] as const,
  adminPromotions: ['admin-promotions'] as const,
  adminStats: (from?: string, to?: string) => ['admin-stats', from ?? null, to ?? null] as const,
  adminAudit: (page: number) => ['admin-audit', page] as const,
}
