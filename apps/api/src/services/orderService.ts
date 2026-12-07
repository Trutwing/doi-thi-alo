import type {
  CartItemInput, CreateOrderRequest, ActionRequest, OrderAction, OrderDto, OrderItemDto, OrderStatus, OrderSummary, Paged, PayRequest,
  PoolOrder, QuoteRequest, QuoteResponse, ReviewDto, ReviewRequest, ShipperSummary, Area,
} from '@dta/shared'
import { ACTIVE_STATUSES, CONFIRM_TIMEOUT_MIN, MAX_ACTIVE_DELIVERIES, ORDER_STATUS_LABEL, PAYMENT_TIMEOUT_MIN, POOL_STATUSES, TERMINAL_STATUSES } from '@dta/shared'
import type { Ctx } from '../context'
import { transaction } from '../db/connection'
import { fail } from '../http/errors'
import { addressById } from '../repositories/addresses'
import { areaById } from '../repositories/areas'
import { dishById } from '../repositories/menu'
import { bumpUsed, promotionByCode } from '../repositories/promotions'
import { restaurantById } from '../repositories/restaurants'
import {
  activeCountOfShipper, eventsOf, expiredPendingPayment, expiredPlaced, insertItem, insertOrder, insertPayment, itemsOf, lastChargeReference,
  listOrders, orderById, patchOrder, poolOrders, setOrderCode, type OrderJoined, type OrderPatch, type SummaryRow,
} from '../repositories/orders'
import { dishRatingsOf, insertReview, insertReviewDish, reviewByOrder } from '../repositories/reviews'
import { userById } from '../repositories/users'
import { maskName, orderCode } from '../util/text'
import { addMinutes, iso, isOpenNow, vnDate, vnDayEnd, vnDayStart } from '../util/time'
import { allowedActions, defaultNote, evaluate, type MachineContext } from '../domain/orderStateMachine'
import { SYSTEM_ACTOR, type Actor, type OrderRef } from '../events/eventBus'
import { createPaymentStrategy } from '../domain/payment'
import { computeTotals, defaultDeliveryFee } from '../domain/pricing'
import { assertPromotionUsable, discountStrategyFor } from '../domain/promotions'
import { distanceToArea, offsetOf, paged, type PageQuery, type Viewer } from './common'

const vnd = (n: number) => `${n.toLocaleString('vi-VN')}đ`

// =====================================================================================
// Báo giá (FR06, FR08, BR03, BR04, BR05, BR13)
// =====================================================================================
interface Priced extends QuoteResponse {
  area: Area
  address: { recipientName: string; phone: string; street: string } | null
  promoId: number | null
}

export function priceCart(ctx: Ctx, customer: Viewer, req: QuoteRequest): Priced {
  if (!req.items.length) throw fail.validation('Giỏ hàng đang trống.', { items: 'Hãy chọn ít nhất một món.' })
  const r = restaurantById(ctx.db, req.restaurantId)
  if (!r || r.status !== 'approved') throw fail.notFound('Không tìm thấy quán này.') // BR02
  const now = ctx.clock.now()

  const items: OrderItemDto[] = req.items.map((it) => {
    const d = dishById(ctx.db, it.dishId)
    if (!d || d.deleted_at) throw fail.rule('BR04', 'Có món không còn trong thực đơn. Hãy xóa món đó khỏi giỏ.')
    // BR03: một đơn chỉ gồm món của một quán
    if (d.restaurant_id !== r.id) throw fail.rule('BR03', 'Mỗi đơn chỉ đặt món của một quán. Hãy đặt riêng đơn cho quán khác.')
    // BR04: chỉ đặt món đang bán
    if (!d.is_available) throw fail.rule('BR04', `Món "${d.name}" đang hết. Hãy bỏ món này khỏi giỏ.`)
    return { dishId: d.id, name: d.name, unitPrice: d.price, quantity: it.quantity, note: it.note?.trim() || null, lineTotal: d.price * it.quantity }
  })
  if (!isOpenNow(!!r.is_open, r.open_time, r.close_time, now))
    throw fail.rule('BR04', `Quán đang đóng cửa. Quán mở từ ${r.open_time} đến ${r.close_time}.`)

  let area: Area | undefined
  let address: Priced['address'] = null
  if (req.addressId) {
    const a = addressById(ctx.db, req.addressId)
    if (!a || a.user_id !== customer.id) throw fail.validation('Không tìm thấy địa chỉ giao hàng.', { addressId: 'Chọn một địa chỉ của bạn.' })
    area = areaById(ctx.db, a.area_id)
    address = { recipientName: a.recipient_name, phone: a.phone, street: a.street }
  } else if (req.areaId) area = areaById(ctx.db, req.areaId)
  if (!area) throw fail.validation('Hãy chọn địa chỉ giao hàng.', { addressId: 'Chọn địa chỉ giao hàng.' })

  const km = distanceToArea(r, area)
  if (km > r.delivery_radius_km)
    throw fail.rule('BR04', `Quán chỉ giao trong bán kính ${r.delivery_radius_km} km, địa chỉ của bạn cách khoảng ${km} km.`)
  const deliveryFee = defaultDeliveryFee.fee(km)
  const subtotal = items.reduce((s, i) => s + i.lineTotal, 0)

  let discount = 0
  let promo: QuoteResponse['promo'] = null
  let promoId: number | null = null
  if (req.promoCode?.trim()) {
    const p = promotionByCode(ctx.db, req.promoCode.trim())
    if (!p) throw fail.rule('BR05', `Mã ${req.promoCode.trim().toUpperCase()} không tồn tại.`)
    assertPromotionUsable(p, now, subtotal)
    discount = discountStrategyFor(p.type).discount(p, { subtotal, deliveryFee })
    const t = computeTotals(subtotal, deliveryFee, discount)
    discount = t.discount
    promoId = p.id
    promo = { code: p.code, type: p.type, value: p.value, description: p.description, discount }
  }
  const totals = computeTotals(subtotal, deliveryFee, discount)
  return { restaurantId: r.id, items, ...totals, distanceKm: km, promo, area, address, promoId }
}

export function quote(ctx: Ctx, customer: Viewer, req: QuoteRequest): QuoteResponse {
  const { area: _a, address: _b, promoId: _c, ...out } = priceCart(ctx, customer, req)
  return out
}

// =====================================================================================
// Đặt hàng (FR07, FR09, BR06, BR11)
// =====================================================================================
function ref(o: OrderJoined, over: Partial<OrderJoined> = {}): OrderRef {
  const x = { ...o, ...over }
  return { id: x.id, code: x.code, status: x.status, customerId: x.customer_id, restaurantId: x.restaurant_id, shipperId: x.shipper_id, reachedRestaurant: x.placed_at !== null }
}
const actorOf = (v: Viewer): Actor => ({ id: v.id, role: v.role, name: v.name })

export function createOrder(ctx: Ctx, customer: Viewer, req: CreateOrderRequest): OrderDto {
  const id = transaction(ctx.db, () => {
    const priced = priceCart(ctx, customer, req)
    if (!priced.address) throw fail.validation('Hãy chọn địa chỉ giao hàng.', { addressId: 'Chọn địa chỉ giao hàng.' })
    const strategy = createPaymentStrategy(req.paymentMethod, ctx.gateway)
    const init = strategy.initialState()
    const now = ctx.clock.now()
    const reached = init.status === 'placed'
    const orderId = insertOrder(ctx.db, {
      customerId: customer.id, restaurantId: priced.restaurantId, status: init.status, paymentMethod: req.paymentMethod, paymentStatus: init.paymentStatus,
      recipientName: priced.address.recipientName, recipientPhone: priced.address.phone, street: priced.address.street, areaId: priced.area.id,
      distanceKm: priced.distanceKm, subtotal: priced.subtotal, deliveryFee: priced.deliveryFee, discount: priced.discount, total: priced.total,
      promoId: priced.promoId, promoCode: priced.promo?.code ?? null, note: req.note?.trim() || null,
      confirmDeadline: reached ? iso(addMinutes(now, CONFIRM_TIMEOUT_MIN)) : null, placedAt: reached ? iso(now) : null, createdAt: iso(now),
    })
    setOrderCode(ctx.db, orderId, orderCode(orderId))
    for (const it of priced.items) insertItem(ctx.db, orderId, { dishId: it.dishId!, name: it.name, unitPrice: it.unitPrice, quantity: it.quantity, note: it.note })
    if (priced.promoId) bumpUsed(ctx.db, priced.promoId, 1)
    const row = orderById(ctx.db, orderId)!
    ctx.bus.emit({
      type: 'order.created', at: iso(now), order: ref(row), actor: actorOf(customer),
      note: reached ? 'Khách đặt đơn, chờ quán xác nhận' : 'Khách đặt đơn, chờ thanh toán online',
    })
    return orderId
  })
  return getOrder(ctx, customer, id)
}

// =====================================================================================
// Xem đơn (FR10, FR11, FR27, NFR04, NFR05)
// =====================================================================================
function canSee(o: OrderJoined, v: Viewer): boolean {
  switch (v.role) {
    case 'admin': return true
    case 'customer': return o.customer_id === v.id
    case 'restaurant': return v.restaurantId === o.restaurant_id && o.placed_at !== null
    case 'shipper': return o.shipper_id === v.id || (o.shipper_id === null && POOL_STATUSES.includes(o.status))
  }
}
/** NFR05: số điện thoại và địa chỉ chi tiết chỉ hiện với khách của đơn, quán của đơn, shipper đang giữ đơn và admin. */
function seesContact(o: OrderJoined, v: Viewer): boolean {
  switch (v.role) {
    case 'admin': return true
    case 'customer': return o.customer_id === v.id
    case 'restaurant': return v.restaurantId === o.restaurant_id && o.placed_at !== null
    case 'shipper': return o.shipper_id === v.id
  }
}

const machineCtx = (ctx: Ctx, o: OrderJoined, v: Viewer): MachineContext => ({
  actor: { id: v.id, role: v.role, restaurantId: v.restaurantId },
  order: { status: o.status, customerId: o.customer_id, restaurantId: o.restaurant_id, shipperId: o.shipper_id, placedAt: o.placed_at },
  activeCountOf: (sid) => activeCountOfShipper(ctx.db, sid),
})

function reviewDto(ctx: Ctx, orderId: number): ReviewDto | null {
  const rv = reviewByOrder(ctx.db, orderId)
  if (!rv) return null
  return {
    id: rv.id, orderId, rating: rv.rating, comment: rv.comment, customerName: maskName(rv.customer_name), createdAt: rv.created_at,
    dishRatings: dishRatingsOf(ctx.db, rv.id).map((d) => ({ dishId: d.dish_id, dishName: d.dish_name, rating: d.rating })),
  }
}

export function toOrderDto(ctx: Ctx, o: OrderJoined, v: Viewer): OrderDto {
  const contact = seesContact(o, v)
  const items: OrderItemDto[] = itemsOf(ctx.db, o.id).map((i) => ({
    dishId: i.dish_id, name: i.name, unitPrice: i.unit_price, quantity: i.quantity, note: i.note, lineTotal: i.unit_price * i.quantity,
  }))
  const review = reviewDto(ctx, o.id)
  return {
    id: o.id, code: o.code, status: o.status,
    customer: { id: o.customer_id, name: contact ? o.customer_name : maskName(o.customer_name), phone: contact ? o.customer_phone : null },
    restaurant: { id: o.restaurant_id, name: o.restaurant_name, phone: o.restaurant_phone, street: o.restaurant_street, areaName: o.restaurant_area_name, artSeed: o.restaurant_art_seed },
    shipper: o.shipper_id ? { id: o.shipper_id, name: o.shipper_name!, phone: v.role === 'shipper' && v.id !== o.shipper_id ? null : o.shipper_phone } : null,
    delivery: {
      recipientName: contact ? o.recipient_name : null, phone: contact ? o.recipient_phone : null, street: contact ? o.street : null,
      areaName: o.area_name, distanceKm: o.distance_km,
    },
    items, subtotal: o.subtotal, deliveryFee: o.delivery_fee, discount: o.discount, total: o.total, promoCode: o.promo_code,
    paymentMethod: o.payment_method, paymentStatus: o.payment_status, note: o.note,
    cancelReason: o.cancel_reason, rejectReason: o.reject_reason, failReason: o.fail_reason,
    confirmDeadline: o.status === 'placed' ? o.confirm_deadline : null, createdAt: o.created_at, updatedAt: o.updated_at,
    timeline: eventsOf(ctx.db, o.id).map((e) => ({ status: e.status, at: e.at, actorRole: e.actor_role as OrderDto['timeline'][number]['actorRole'], actorName: e.actor_name, note: e.note })),
    review, allowedActions: allowedActions(machineCtx(ctx, o, v)),
    canReview: v.role === 'customer' && o.customer_id === v.id && o.status === 'delivered' && !review,
  }
}

export function getOrder(ctx: Ctx, v: Viewer, id: number): OrderDto {
  const o = orderById(ctx.db, id)
  if (!o || !canSee(o, v)) throw fail.notFound('Không tìm thấy đơn hàng này.')
  return toOrderDto(ctx, o, v)
}

export interface OrderListQuery extends PageQuery {
  status?: string
  q?: string
  restaurantId?: number
  from?: string
  to?: string
}

const toSummary = (r: SummaryRow): OrderSummary => ({
  id: r.id, code: r.code, status: r.status, restaurantId: r.restaurant_id, restaurantName: r.restaurant_name, customerName: r.customer_name,
  shipperName: r.shipper_name, areaName: r.area_name, itemCount: r.item_count, firstItemName: r.first_item_name ?? '', total: r.total,
  paymentMethod: r.payment_method, paymentStatus: r.payment_status, createdAt: r.created_at, confirmDeadline: r.status === 'placed' ? r.confirm_deadline : null,
})

export function parseStatuses(s?: string): OrderStatus[] | undefined {
  if (!s) return undefined
  const out = new Set<OrderStatus>()
  for (const part of s.split(',').map((x) => x.trim()).filter(Boolean)) {
    if (part === 'active') ['pending_payment', ...ACTIVE_STATUSES].forEach((x) => out.add(x as OrderStatus))
    else if (part === 'done') TERMINAL_STATUSES.forEach((x) => out.add(x))
    else if (part in ORDER_STATUS_LABEL) out.add(part as OrderStatus)
    else throw fail.validation(`Trạng thái "${part}" không hợp lệ.`, { status: 'Trạng thái không hợp lệ.' })
  }
  return [...out]
}

export function listOrdersFor(ctx: Ctx, v: Viewer, q: OrderListQuery): Paged<OrderSummary> {
  const { rows, total } = listOrders(ctx.db, {
    customerId: v.role === 'customer' ? v.id : undefined,
    restaurantScopeId: v.role === 'restaurant' ? (v.restaurantId ?? -1) : undefined,
    shipperId: v.role === 'shipper' ? v.id : undefined,
    statuses: parseStatuses(q.status), q: q.q ? q.q.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd') : undefined,
    restaurantId: v.role === 'admin' ? q.restaurantId : undefined,
    fromIso: q.from ? iso(vnDayStart(q.from)) : undefined, toIso: q.to ? iso(vnDayEnd(q.to)) : undefined,
    limit: q.pageSize, offset: offsetOf(q),
  })
  return paged(rows.map(toSummary), total, q)
}

// =====================================================================================
// Chuyển trạng thái (State machine + Observer)
// =====================================================================================
/** Hủy hoặc từ chối: hoàn tiền nếu đã trả online (BR14) và trả lại lượt dùng mã khuyến mãi (BR05). */
function settleOnClose(ctx: Ctx, o: OrderJoined, patch: OrderPatch, nowIso: string) {
  const strategy = createPaymentStrategy(o.payment_method, ctx.gateway)
  const out = strategy.refund({ code: o.code, total: o.total, paymentStatus: o.payment_status }, lastChargeReference(ctx.db, o.id))
  if (out.result) {
    insertPayment(ctx.db, { orderId: o.id, kind: 'refund', status: out.result.ok ? 'success' : 'failed', amount: o.total, reference: out.result.reference, at: nowIso })
    patch.payment_status = out.paymentStatus
  }
  if (o.promo_id && o.promo_counted) {
    bumpUsed(ctx.db, o.promo_id, -1)
    patch.promo_counted = 0
  }
  patch.confirm_deadline = null
}

function commit(ctx: Ctx, o: OrderJoined, patch: OrderPatch, meta: {
  action: OrderAction | 'pay' | 'expire'; actor: Actor; note: string | null; becamePlaced?: boolean; enteredPool?: boolean
}): OrderJoined {
  patchOrder(ctx.db, o.id, patch)
  const fresh = orderById(ctx.db, o.id)!
  ctx.bus.emit({
    type: 'order.transitioned', at: patch.updated_at as string, order: ref(fresh), action: meta.action, fromStatus: o.status, previousShipperId: o.shipper_id,
    becamePlaced: !!meta.becamePlaced, enteredPool: !!meta.enteredPool, actor: meta.actor, note: meta.note,
    message: `Đơn ${o.code}: ${meta.note ?? defaultNote(meta.action)}`,
  })
  return fresh
}

export function act(ctx: Ctx, v: Viewer, orderId: number, action: OrderAction, input: ActionRequest = {}): OrderDto {
  transaction(ctx.db, () => {
    const o = orderById(ctx.db, orderId)
    if (!o) throw fail.notFound('Không tìm thấy đơn hàng này.')
    // không để lộ sự tồn tại của đơn với người ngoài cuộc (NFR04). Riêng "nhận đơn" vẫn cho thấy lỗi
    // "đã có shipper khác nhận" khi hai shipper bấm cùng lúc (BR09).
    const visible = canSee(o, v) || (v.role === 'shipper' && action === 'accept' && POOL_STATUSES.includes(o.status))
    if (!visible) throw fail.notFound('Không tìm thấy đơn hàng này.')
    const { to } = evaluate(action, machineCtx(ctx, o, v), input)
    const now = iso(ctx.clock.now())
    const patch: OrderPatch = { updated_at: now }
    const reason = input.reason?.trim() || null
    let note: string | null = reason
    let enteredPool = false
    switch (action) {
      case 'accept': patch.shipper_id = v.id; note = `Shipper ${v.name} nhận đơn`; break
      case 'assign': {
        const s = userById(ctx.db, input.shipperId!)
        if (!s || s.role !== 'shipper' || s.is_locked) throw fail.validation('Shipper này không còn hoạt động.', { shipperId: 'Chọn shipper khác.' })
        patch.shipper_id = s.id
        note = `Admin phân công cho ${s.name}`
        break
      }
      case 'release': patch.shipper_id = null; enteredPool = true; note = `Shipper ${v.name} trả đơn về chợ đơn`; break
      case 'unassign': patch.shipper_id = null; enteredPool = true; note = 'Admin bỏ phân công shipper'; break
      case 'confirm': patch.status = to; patch.confirm_deadline = null; enteredPool = o.shipper_id === null; break
      case 'reject': patch.status = to; patch.reject_reason = reason; settleOnClose(ctx, o, patch, now); break
      case 'cancel': patch.status = to; patch.cancel_reason = reason; settleOnClose(ctx, o, patch, now); break
      case 'deliver': {
        patch.status = to
        patch.delivered_at = now
        patch.payment_status = createPaymentStrategy(o.payment_method, ctx.gateway).onDelivered(o.payment_status) // COD: shipper thu tiền (BR06)
        break
      }
      case 'fail': patch.status = to; patch.fail_reason = reason; break
      default: patch.status = to
    }
    commit(ctx, o, patch, { action, actor: actorOf(v), note, enteredPool })
  })
  return getOrder(ctx, v, orderId)
}

// =====================================================================================
// Thanh toán online giả lập (FR09, BR06)
// =====================================================================================
export function paySimulate(ctx: Ctx, v: Viewer, orderId: number, req: PayRequest): OrderDto {
  transaction(ctx.db, () => {
    const o = orderById(ctx.db, orderId)
    if (!o || o.customer_id !== v.id) throw fail.notFound('Không tìm thấy đơn hàng này.')
    if (o.status !== 'pending_payment') throw fail.conflict('Đơn này không còn ở bước chờ thanh toán.', 'BR06')
    const strategy = createPaymentStrategy(o.payment_method, ctx.gateway)
    const now = ctx.clock.now()
    const nowIso = iso(now)
    const res = strategy.charge(o.code, o.total, req.result)
    insertPayment(ctx.db, { orderId: o.id, kind: 'charge', status: res.ok ? 'success' : 'failed', amount: o.total, reference: res.reference, at: nowIso })
    if (res.ok) {
      // BR06: chỉ sau khi thanh toán thành công đơn mới tới quán
      commit(ctx, o, { status: 'placed', payment_status: 'paid', placed_at: nowIso, confirm_deadline: iso(addMinutes(now, CONFIRM_TIMEOUT_MIN)), updated_at: nowIso }, {
        action: 'pay', actor: actorOf(v), note: 'Thanh toán online thành công, chờ quán xác nhận', becamePlaced: true,
      })
    } else {
      patchOrder(ctx.db, o.id, { payment_status: 'failed', updated_at: nowIso })
      ctx.bus.emit({ type: 'order.paymentFailed', at: nowIso, order: ref(orderById(ctx.db, o.id)!), actor: actorOf(v), note: `Thanh toán không thành công: ${res.message}. Bạn có thể thử lại.` })
    }
  })
  return getOrder(ctx, v, orderId)
}

// =====================================================================================
// Hết hạn tự động (BR07, quá hạn thanh toán)
// =====================================================================================
/** Chạy bởi bộ hẹn giờ mỗi 30 giây. Trả về số đơn đã hủy. */
export function runExpiry(ctx: Ctx): number {
  const now = ctx.clock.now()
  const nowIso = iso(now)
  let n = 0
  const close = (id: number, note: string) =>
    transaction(ctx.db, () => {
      const o = orderById(ctx.db, id)
      if (!o || (o.status !== 'placed' && o.status !== 'pending_payment')) return
      const patch: OrderPatch = { status: 'cancelled', cancel_reason: note, updated_at: nowIso }
      settleOnClose(ctx, o, patch, nowIso)
      commit(ctx, o, patch, { action: 'expire', actor: SYSTEM_ACTOR, note })
      n++
    })
  for (const r of expiredPlaced(ctx.db, nowIso)) close(r.id, `Quán không xác nhận trong ${CONFIRM_TIMEOUT_MIN} phút`) // BR07
  for (const r of expiredPendingPayment(ctx.db, iso(addMinutes(now, -PAYMENT_TIMEOUT_MIN)))) close(r.id, 'Hết hạn thanh toán')
  return n
}

// =====================================================================================
// Đánh giá (FR13, BR12)
// =====================================================================================
export function reviewOrder(ctx: Ctx, v: Viewer, orderId: number, req: ReviewRequest): ReviewDto {
  return transaction(ctx.db, () => {
    const o = orderById(ctx.db, orderId)
    if (!o || o.customer_id !== v.id) throw fail.notFound('Không tìm thấy đơn hàng này.')
    if (o.status !== 'delivered') throw fail.rule('BR12', 'Chỉ đánh giá được đơn đã giao.')
    if (reviewByOrder(ctx.db, orderId)) throw fail.rule('BR12', 'Bạn đã đánh giá đơn này rồi.')
    const inOrder = new Set(itemsOf(ctx.db, orderId).map((i) => i.dish_id).filter((x): x is number => x !== null))
    const seen = new Set<number>()
    for (const d of req.dishRatings ?? []) {
      if (!inOrder.has(d.dishId)) throw fail.validation('Chỉ đánh giá được món có trong đơn.', { dishRatings: 'Có món không thuộc đơn này.' })
      if (seen.has(d.dishId)) throw fail.validation('Mỗi món chỉ đánh giá một lần.', { dishRatings: 'Món bị trùng.' })
      seen.add(d.dishId)
    }
    const id = insertReview(ctx.db, { orderId, restaurantId: o.restaurant_id, customerId: v.id, rating: req.rating, comment: req.comment?.trim() || null, createdAt: iso(ctx.clock.now()) })
    for (const d of req.dishRatings ?? []) insertReviewDish(ctx.db, id, d.dishId, d.rating)
    return reviewDto(ctx, orderId)!
  })
}

// =====================================================================================
// Shipper (FR20)
// =====================================================================================
export function shipperPool(ctx: Ctx): PoolOrder[] {
  return poolOrders(ctx.db).map((o) => ({
    id: o.id, code: o.code, status: o.status, restaurantName: o.restaurant_name, restaurantStreet: o.restaurant_street, restaurantAreaName: o.restaurant_area_name,
    deliveryAreaName: o.area_name, distanceKm: o.distance_km, shipFee: o.delivery_fee, collectAmount: o.payment_method === 'cod' ? o.total : 0,
    itemCount: o.item_count, createdAt: o.created_at,
  }))
}

export function shipperSummary(ctx: Ctx, v: Viewer): ShipperSummary {
  const today = vnDate(ctx.clock.now())
  const { rows } = listOrders(ctx.db, { shipperId: v.id, statuses: ['delivered'], fromIso: iso(vnDayStart(today)), toIso: iso(vnDayEnd(today)), limit: 1000, offset: 0 })
  const earnings = rows.reduce((s, r) => s + (orderById(ctx.db, r.id)?.delivery_fee ?? 0), 0)
  return { activeCount: activeCountOfShipper(ctx.db, v.id), maxActive: MAX_ACTIVE_DELIVERIES, deliveredToday: rows.length, earningsToday: earnings }
}

export { vnd }
export type { CartItemInput }
