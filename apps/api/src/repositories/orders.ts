import type { OrderStatus, PaymentMethod, PaymentStatus } from '@dta/shared'
import { all, get, run, scalar, type Db, type Param } from '../db/connection'

export interface OrderRow {
  id: number
  code: string
  customer_id: number
  restaurant_id: number
  shipper_id: number | null
  status: OrderStatus
  payment_method: PaymentMethod
  payment_status: PaymentStatus
  recipient_name: string
  recipient_phone: string
  street: string
  area_id: number
  distance_km: number
  subtotal: number
  delivery_fee: number
  discount: number
  total: number
  promo_id: number | null
  promo_code: string | null
  promo_counted: number
  note: string | null
  cancel_reason: string | null
  reject_reason: string | null
  fail_reason: string | null
  confirm_deadline: string | null
  placed_at: string | null
  delivered_at: string | null
  created_at: string
  updated_at: string
}

export interface OrderJoined extends OrderRow {
  area_name: string
  customer_name: string
  customer_phone: string
  restaurant_name: string
  restaurant_phone: string
  restaurant_street: string
  restaurant_area_name: string
  restaurant_art_seed: number
  restaurant_owner_id: number
  shipper_name: string | null
  shipper_phone: string | null
}

const joined = `select o.*, ar.name as area_name, cu.name as customer_name, cu.phone as customer_phone,
    r.name as restaurant_name, r.phone as restaurant_phone, r.street as restaurant_street, rar.name as restaurant_area_name,
    r.art_seed as restaurant_art_seed, r.owner_id as restaurant_owner_id, sh.name as shipper_name, sh.phone as shipper_phone
  from orders o
  join areas ar on ar.id = o.area_id
  join users cu on cu.id = o.customer_id
  join restaurants r on r.id = o.restaurant_id
  join areas rar on rar.id = r.area_id
  left join users sh on sh.id = o.shipper_id`

export const orderById = (db: Db, id: number) => get<OrderJoined>(db, `${joined} where o.id = ?`, id)

export function insertOrder(db: Db, o: {
  customerId: number; restaurantId: number; status: OrderStatus; paymentMethod: PaymentMethod; paymentStatus: PaymentStatus
  recipientName: string; recipientPhone: string; street: string; areaId: number; distanceKm: number
  subtotal: number; deliveryFee: number; discount: number; total: number; promoId: number | null; promoCode: string | null
  note: string | null; confirmDeadline: string | null; placedAt: string | null; createdAt: string
}): number {
  const tmp = `TMP-${Math.random().toString(36).slice(2, 10)}`
  return run(
    db,
    `insert into orders(code, customer_id, restaurant_id, status, payment_method, payment_status, recipient_name, recipient_phone, street, area_id,
       distance_km, subtotal, delivery_fee, discount, total, promo_id, promo_code, promo_counted, note, confirm_deadline, placed_at, created_at, updated_at)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    tmp, o.customerId, o.restaurantId, o.status, o.paymentMethod, o.paymentStatus, o.recipientName, o.recipientPhone, o.street, o.areaId,
    o.distanceKm, o.subtotal, o.deliveryFee, o.discount, o.total, o.promoId, o.promoCode, o.promoId ? 1 : 0, o.note, o.confirmDeadline, o.placedAt,
    o.createdAt, o.createdAt,
  ).id
}
export const setOrderCode = (db: Db, id: number, code: string) => run(db, 'update orders set code = ? where id = ?', code, id)

const PATCHABLE = [
  'status', 'payment_status', 'shipper_id', 'cancel_reason', 'reject_reason', 'fail_reason', 'confirm_deadline',
  'placed_at', 'delivered_at', 'promo_counted', 'updated_at',
] as const
export type OrderPatch = Partial<Record<(typeof PATCHABLE)[number], Param>>

/** Cập nhật một số cột của đơn (chỉ cột nằm trong danh sách cho phép). */
export function patchOrder(db: Db, id: number, patch: OrderPatch) {
  const keys = PATCHABLE.filter((k) => k in patch)
  if (keys.length === 0) return
  run(db, `update orders set ${keys.map((k) => `${k} = ?`).join(', ')} where id = ?`, ...keys.map((k) => patch[k] as Param), id)
}

export interface ItemRow { id: number; order_id: number; dish_id: number | null; name: string; unit_price: number; quantity: number; note: string | null }
export const itemsOf = (db: Db, orderId: number) => all<ItemRow>(db, 'select * from order_items where order_id = ? order by id', orderId)
export const insertItem = (db: Db, orderId: number, i: { dishId: number; name: string; unitPrice: number; quantity: number; note: string | null }) =>
  run(db, 'insert into order_items(order_id, dish_id, name, unit_price, quantity, note) values (?, ?, ?, ?, ?, ?)', orderId, i.dishId, i.name, i.unitPrice, i.quantity, i.note)

export interface EventRow { id: number; order_id: number; status: OrderStatus; at: string; actor_role: string; actor_id: number | null; actor_name: string | null; note: string | null }
export const eventsOf = (db: Db, orderId: number) => all<EventRow>(db, 'select * from order_events where order_id = ? order by id', orderId)
export const insertOrderEvent = (db: Db, e: { orderId: number; status: OrderStatus; at: string; actorRole: string; actorId: number | null; actorName: string | null; note: string | null }) =>
  run(db, 'insert into order_events(order_id, status, at, actor_role, actor_id, actor_name, note) values (?, ?, ?, ?, ?, ?, ?)',
    e.orderId, e.status, e.at, e.actorRole, e.actorId, e.actorName, e.note)

export const insertPayment = (db: Db, p: { orderId: number; kind: 'charge' | 'refund'; status: 'success' | 'failed'; amount: number; reference: string | null; at: string }) =>
  run(db, 'insert into payments(order_id, kind, status, amount, reference, at) values (?, ?, ?, ?, ?, ?)', p.orderId, p.kind, p.status, p.amount, p.reference, p.at)
export const lastChargeReference = (db: Db, orderId: number) =>
  get<{ reference: string | null }>(db, "select reference from payments where order_id = ? and kind = 'charge' and status = 'success' order by id desc limit 1", orderId)?.reference ?? null

/** BR10: đơn còn chiếm chỗ của shipper. */
export const activeCountOfShipper = (db: Db, shipperId: number) =>
  scalar(db, "select count(*) from orders where shipper_id = ? and status in ('confirmed','preparing','ready','delivering')", shipperId)

export interface SummaryRow {
  id: number; code: string; status: OrderStatus; restaurant_id: number; restaurant_name: string; customer_name: string
  shipper_name: string | null; area_name: string; item_count: number; first_item_name: string | null; total: number
  payment_method: PaymentMethod; payment_status: PaymentStatus; created_at: string; confirm_deadline: string | null
}

export interface OrderFilter {
  customerId?: number
  /** phạm vi quán: chỉ đơn đã tới quán (BR06) */
  restaurantScopeId?: number
  shipperId?: number
  statuses?: OrderStatus[]
  q?: string
  restaurantId?: number
  fromIso?: string
  toIso?: string
  limit: number
  offset: number
}

export function listOrders(db: Db, f: OrderFilter): { rows: SummaryRow[]; total: number } {
  const where: string[] = ['1 = 1']
  const p: Param[] = []
  if (f.customerId) { where.push('o.customer_id = ?'); p.push(f.customerId) }
  if (f.restaurantScopeId) { where.push('o.restaurant_id = ? and o.placed_at is not null'); p.push(f.restaurantScopeId) }
  if (f.shipperId) { where.push('o.shipper_id = ?'); p.push(f.shipperId) }
  if (f.restaurantId) { where.push('o.restaurant_id = ?'); p.push(f.restaurantId) }
  if (f.statuses?.length) { where.push(`o.status in (${f.statuses.map(() => '?').join(',')})`); p.push(...f.statuses) }
  if (f.fromIso) { where.push('o.created_at >= ?'); p.push(f.fromIso) }
  if (f.toIso) { where.push('o.created_at < ?'); p.push(f.toIso) }
  if (f.q) {
    const like = `%${f.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`
    where.push("(upper(o.code) like upper(?) escape '\\' or r.name_search like lower(?) escape '\\' or lower(cu.name) like lower(?) escape '\\')")
    p.push(like, like, like)
  }
  const from = `from orders o join restaurants r on r.id = o.restaurant_id join users cu on cu.id = o.customer_id
    left join users sh on sh.id = o.shipper_id join areas ar on ar.id = o.area_id where ${where.join(' and ')}`
  const total = scalar(db, `select count(*) ${from}`, ...p)
  const rows = all<SummaryRow>(
    db,
    `select o.id, o.code, o.status, o.restaurant_id, r.name as restaurant_name, cu.name as customer_name, sh.name as shipper_name, ar.name as area_name,
       (select coalesce(sum(i.quantity), 0) from order_items i where i.order_id = o.id) as item_count,
       (select i.name from order_items i where i.order_id = o.id order by i.id limit 1) as first_item_name,
       o.total, o.payment_method, o.payment_status, o.created_at, o.confirm_deadline
     ${from} order by o.created_at desc, o.id desc limit ? offset ?`,
    ...p, f.limit, f.offset,
  )
  return { rows, total }
}

export function poolOrders(db: Db) {
  return all<OrderJoined & { item_count: number }>(
    db,
    `select * from (${joined.replace('select o.*,', 'select o.*, (select coalesce(sum(i.quantity),0) from order_items i where i.order_id = o.id) as item_count,')}
       where o.shipper_id is null and o.status in ('confirmed','preparing','ready')) order by id`,
  )
}

export const expiredPlaced = (db: Db, nowIso: string) =>
  all<{ id: number }>(db, "select id from orders where status = 'placed' and confirm_deadline is not null and confirm_deadline <= ?", nowIso)
export const expiredPendingPayment = (db: Db, cutoffIso: string) =>
  all<{ id: number }>(db, "select id from orders where status = 'pending_payment' and created_at <= ?", cutoffIso)

/** Đơn của một khoảng thời gian, dùng cho thống kê. */
export interface StatRow { id: number; restaurant_id: number; status: OrderStatus; created_at: string; delivered_at: string | null; subtotal: number; total: number; payment_method: PaymentMethod }
export function statRows(db: Db, fromIso: string, toIso: string, restaurantId?: number) {
  return all<StatRow>(
    db,
    `select id, restaurant_id, status, created_at, delivered_at, subtotal, total, payment_method from orders
     where created_at >= ? and created_at < ? and placed_at is not null ${restaurantId ? 'and restaurant_id = ?' : ''} order by created_at`,
    ...(restaurantId ? [fromIso, toIso, restaurantId] : [fromIso, toIso]),
  )
}
export function topDishes(db: Db, restaurantId: number, fromIso: string, toIso: string, limit: number) {
  return all<{ dish_id: number | null; name: string; quantity: number; revenue: number }>(
    db,
    `select i.dish_id, i.name, sum(i.quantity) as quantity, sum(i.quantity * i.unit_price) as revenue
       from order_items i join orders o on o.id = i.order_id
      where o.restaurant_id = ? and o.status = 'delivered' and o.created_at >= ? and o.created_at < ?
      group by coalesce(i.dish_id, i.name), i.name order by quantity desc, revenue desc limit ?`,
    restaurantId, fromIso, toIso, limit,
  )
}
