import bcrypt from 'bcryptjs'
import { pathToFileURL } from 'node:url'
import fs from 'node:fs'
import { AREAS, CONFIRM_TIMEOUT_MIN, DEMO_PASSWORD, ORDER_STATUS_LABEL } from '@dta/shared'
import type { OrderStatus, PaymentMethod, Role } from '@dta/shared'
import { loadConfig } from '../config'
import { closeDb, openDb, run, transaction, type Db } from './connection'
import { CUSTOMERS, RESTAURANTS, REVIEW_COMMENTS, SHIPPERS } from './seedData'
import { defaultDeliveryFee } from '../domain/pricing'
import { assertPromotionUsable, discountStrategyFor } from '../domain/promotions'
import { insertAddress } from '../repositories/addresses'
import { areaById } from '../repositories/areas'
import { dishesOf, insertCategory, insertDish } from '../repositories/menu'
import { insertItem, insertOrder, insertOrderEvent, insertPayment, patchOrder, setOrderCode } from '../repositories/orders'
import { bumpUsed, insertPromotion, promotionByCode } from '../repositories/promotions'
import { insertRestaurant, restaurantById } from '../repositories/restaurants'
import { insertReview, insertReviewDish } from '../repositories/reviews'
import { insertUser } from '../repositories/users'
import { computeTotals } from '../domain/pricing'
import { distanceToArea, nameKey, searchKey } from '../services/common'
import { hashString, orderCode } from '../util/text'
import { addMinutes, iso, vnDate, vnDayStart } from '../util/time'

export interface SeedOptions { now?: Date; bcryptCost?: number; history?: boolean; live?: boolean }

/** Bộ sinh số ngẫu nhiên có hạt giống: lần nào chạy seed cũng ra cùng dữ liệu. */
function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface Ids { admin: number; customers: number[]; shippers: number[]; restaurants: number[]; addresses: number[][] }

export function seedDatabase(db: Db, opts: SeedOptions = {}) {
  const now = opts.now ?? new Date()
  const rand = mulberry32(20261204)
  const pick = <T>(xs: T[]): T => xs[Math.floor(rand() * xs.length)]
  const hash = bcrypt.hashSync(DEMO_PASSWORD, opts.bcryptCost ?? 10)

  transaction(db, () => {
    for (const a of AREAS) run(db, 'insert into areas(id, name, lat, lng) values (?, ?, ?, ?)', a.id, a.name, a.lat, a.lng)
    const createdAt = iso(addMinutes(now, -60 * 24 * 45))
    const user = (name: string, email: string, phone: string, role: Role) => insertUser(db, { name, email, phone, passwordHash: hash, role, createdAt })

    const ids: Ids = { admin: 0, customers: [], shippers: [], restaurants: [], addresses: [] }
    ids.admin = user('Quản trị Đói Thì Alo', 'admin@doithialo.vn', '0900000001', 'admin')
    CUSTOMERS.forEach((c, i) => {
      const uid = user(c.name, `khach${i + 1}@doithialo.vn`, c.phone, 'customer')
      ids.customers.push(uid)
      ids.addresses.push(c.addresses.map((a, j) => insertAddress(db, { userId: uid, label: a.label, recipientName: c.name, phone: c.phone, street: a.street, areaId: a.areaId, isDefault: j === 0 })))
    })
    SHIPPERS.forEach((s, i) => ids.shippers.push(user(s.name, `shipper${i + 1}@doithialo.vn`, s.phone, 'shipper')))

    RESTAURANTS.forEach((r, i) => {
      const owner = user(r.owner, `quan${i + 1}@doithialo.vn`, `0923000${String(i + 1).padStart(3, '0')}`, 'restaurant')
      const rid = insertRestaurant(db, {
        ownerId: owner, name: r.name, nameSearch: searchKey(r.name), description: r.desc, cuisine: r.cuisine, areaId: r.areaId, street: r.street, phone: r.phone,
        openTime: r.open, closeTime: r.close, deliveryRadiusKm: r.radius, prepMinutes: r.prep, artSeed: hashString(r.name) % 997, status: r.status,
        rejectReason: r.reason ?? null, createdAt,
      })
      ids.restaurants.push(rid)
      r.menu.forEach((c, ci) => {
        const cid = insertCategory(db, rid, c.name, nameKey(c.name), ci + 1)
        c.dishes.forEach((d, di) =>
          insertDish(db, {
            restaurantId: rid, categoryId: cid, name: d.name, nameKey: nameKey(d.name), nameSearch: searchKey(d.name), description: d.desc, price: d.price,
            isAvailable: !d.off, artKind: d.art ?? r.cuisine, artSeed: hashString(d.name) % 997, sortOrder: di + 1,
          }))
      })
    })

    // ---------- Khuyến mãi ----------
    const promo = (code: string, description: string, type: 'percent' | 'amount' | 'freeship', value: number, minOrder: number, over: Partial<{ maxDiscount: number | null; usageLimit: number | null; startDays: number; endDays: number; used: number }> = {}) => {
      const id = insertPromotion(db, {
        code, description, type, value, maxDiscount: over.maxDiscount ?? null, minOrder, usageLimit: over.usageLimit ?? null,
        startsAt: iso(addMinutes(now, -1440 * (over.startDays ?? 40))), expiresAt: iso(addMinutes(now, 1440 * (over.endDays ?? 60))), active: true,
      })
      if (over.used) for (let i = 0; i < over.used; i++) bumpUsed(db, id, 1)
    }
    promo('ALO10', 'Giảm 10% tối đa 30.000đ cho đơn từ 80.000đ', 'percent', 10, 80000, { maxDiscount: 30000 })
    promo('FREESHIP', 'Miễn phí giao cho đơn từ 100.000đ', 'freeship', 0, 100000)
    promo('GIAM20K', 'Giảm 20.000đ cho đơn từ 150.000đ', 'amount', 20000, 150000)
    promo('SINHVIEN', 'Giảm 15.000đ cho đơn từ 60.000đ', 'amount', 15000, 60000)
    promo('CHAOHE', 'Mã mùa hè đã hết hạn', 'percent', 15, 50000, { maxDiscount: 25000, startDays: 120, endDays: -20 })
    promo('HETLUOT', 'Mã đã hết lượt dùng', 'amount', 10000, 50000, { usageLimit: 5, used: 5 })

    if (opts.history !== false) seedHistory(db, ids, now, rand, pick)
    if (opts.live !== false) seedLive(db, ids, now)
  })
}

// =====================================================================================
// Đơn hàng mẫu
// =====================================================================================
interface MakeOrder {
  customer: number // chỉ số khách
  addressIdx: number
  restaurant: number // chỉ số trong RESTAURANTS
  dishes: { index: number; qty: number }[] // chỉ số món trong quán
  method: PaymentMethod
  status: OrderStatus
  createdAt: Date
  shipper?: number
  promo?: string
  note?: string
  reason?: string
}

function makeOrder(db: Db, ids: Ids, now: Date, o: MakeOrder, rand: () => number, withReview: boolean): number | null {
  const rid = ids.restaurants[o.restaurant]
  const rest = restaurantById(db, rid)!
  const addr = db.prepare('select * from addresses where id = ?').get(ids.addresses[o.customer][o.addressIdx]) as { id: number; recipient_name: string; phone: string; street: string; area_id: number }
  const area = areaById(db, addr.area_id)!
  const km = distanceToArea(rest, area)
  if (km > rest.delivery_radius_km) return null
  const dishes = dishesOf(db, rid, true)
  const lines = o.dishes.map((d) => ({ dish: dishes[d.index % dishes.length], qty: d.qty }))
  const subtotal = lines.reduce((s, l) => s + l.dish.price * l.qty, 0)
  const fee = defaultDeliveryFee.fee(km)
  let discount = 0
  let promoId: number | null = null
  let promoCode: string | null = null
  if (o.promo && o.status === 'delivered') {
    const p = promotionByCode(db, o.promo)!
    try {
      assertPromotionUsable(p, o.createdAt, subtotal)
      discount = computeTotals(subtotal, fee, discountStrategyFor(p.type).discount(p, { subtotal, deliveryFee: fee })).discount
      promoId = p.id
      promoCode = p.code
    } catch {
      discount = 0
    }
  }
  const t = computeTotals(subtotal, fee, discount)
  const online = o.method === 'online'
  const t0 = o.createdAt
  const at = (m: number) => iso(addMinutes(t0, m))
  const reachedAt = online ? 1 : 0
  const live = o.status === 'placed' || o.status === 'pending_payment'
  const id = insertOrder(db, {
    customerId: ids.customers[o.customer], restaurantId: rid, status: online && o.status !== 'pending_payment' ? 'placed' : o.status === 'pending_payment' ? 'pending_payment' : 'placed',
    paymentMethod: o.method, paymentStatus: 'pending', recipientName: addr.recipient_name, recipientPhone: addr.phone, street: addr.street, areaId: addr.area_id,
    distanceKm: km, subtotal: t.subtotal, deliveryFee: t.deliveryFee, discount: t.discount, total: t.total, promoId, promoCode, note: o.note ?? null,
    confirmDeadline: null, placedAt: o.status === 'pending_payment' ? null : at(reachedAt), createdAt: at(0),
  })
  setOrderCode(db, id, orderCode(id))
  for (const l of lines) insertItem(db, id, { dishId: l.dish.id, name: l.dish.name, unitPrice: l.dish.price, quantity: l.qty, note: null })
  if (promoId) bumpUsed(db, promoId, 1)

  const customerName = addr.recipient_name
  const shipperName = o.shipper !== undefined ? SHIPPERS[o.shipper].name : null
  const ev = (status: OrderStatus, m: number, role: string, actorId: number | null, name: string | null, note: string) =>
    insertOrderEvent(db, { orderId: id, status, at: at(m), actorRole: role, actorId, actorName: name, note })
  const cust = ids.customers[o.customer]
  const prep = rest.prep_minutes

  if (online) {
    ev('pending_payment', 0, 'customer', cust, customerName, 'Khách đặt đơn, chờ thanh toán online')
    insertPayment(db, { orderId: id, kind: 'charge', status: 'success', amount: t.total, reference: `MOCK-${orderCode(id)}-0001`, at: at(1) })
    ev('placed', 1, 'customer', cust, customerName, 'Thanh toán online thành công, chờ quán xác nhận')
  } else ev('placed', 0, 'customer', cust, customerName, 'Khách đặt đơn, chờ quán xác nhận')

  const patch: Parameters<typeof patchOrder>[2] = { status: o.status, updated_at: at(0) }
  const owner = rest.owner_id
  const owner_name = rest.owner_name
  const toConfirm = reachedAt + 2
  const refund = () => {
    if (online) {
      insertPayment(db, { orderId: id, kind: 'refund', status: 'success', amount: t.total, reference: `RV-MOCK-${orderCode(id)}-0001`, at: at(toConfirm + 1) })
      patch.payment_status = 'refunded'
    }
  }
  if (online) patch.payment_status = 'paid'

  switch (o.status) {
    case 'pending_payment': break
    case 'placed':
      patch.confirm_deadline = iso(addMinutes(t0, reachedAt + CONFIRM_TIMEOUT_MIN))
      patch.updated_at = at(reachedAt)
      break
    case 'cancelled':
      ev('cancelled', toConfirm, 'customer', cust, customerName, o.reason ?? 'Khách đổi ý')
      patch.cancel_reason = o.reason ?? 'Khách đổi ý'
      patch.updated_at = at(toConfirm)
      refund()
      if (promoId) bumpUsed(db, promoId, -1)
      break
    case 'rejected':
      ev('rejected', toConfirm, 'restaurant', owner, owner_name, o.reason ?? 'Quán hết nguyên liệu')
      patch.reject_reason = o.reason ?? 'Quán hết nguyên liệu'
      patch.updated_at = at(toConfirm)
      refund()
      break
    default: {
      // các trạng thái đã qua bước xác nhận
      const steps: [OrderStatus, number, string][] = [['confirmed', toConfirm, 'confirm'], ['preparing', toConfirm + 2, 'prepare'], ['ready', toConfirm + 2 + prep, 'ready'], ['delivering', toConfirm + prep + 6, 'pickup'], ['delivered', toConfirm + prep + 22, 'deliver']]
      const final = o.status === 'delivery_failed' ? 'delivering' : o.status
      const order: OrderStatus[] = ['confirmed', 'preparing', 'ready', 'delivering', 'delivered']
      const upto = order.indexOf(final as OrderStatus)
      let last = reachedAt
      for (let i = 0; i <= upto; i++) {
        const [st, m] = steps[i]
        const role = st === 'delivering' || st === 'delivered' ? 'shipper' : 'restaurant'
        const actorId = role === 'shipper' ? ids.shippers[o.shipper ?? 0] : owner
        const actorName = role === 'shipper' ? (shipperName ?? SHIPPERS[0].name) : owner_name
        ev(st, m, role, actorId, actorName, st === 'confirmed' ? 'Quán đã nhận đơn' : st === 'preparing' ? 'Quán bắt đầu làm món' : st === 'ready' ? 'Món đã xong, chờ shipper lấy' : st === 'delivering' ? 'Shipper đã lấy món' : 'Đã giao thành công')
        if (st === 'confirmed' && o.shipper !== undefined)
          ev('confirmed', m + 1, 'shipper', ids.shippers[o.shipper], shipperName, `Shipper ${shipperName} nhận đơn`)
        last = m
      }
      if (o.status === 'delivery_failed') {
        const m = last + 12
        ev('delivery_failed', m, 'shipper', ids.shippers[o.shipper ?? 0], shipperName, o.reason ?? 'Khách không nghe máy')
        patch.fail_reason = o.reason ?? 'Khách không nghe máy'
        last = m
      }
      patch.updated_at = at(last)
      if (o.shipper !== undefined) patch.shipper_id = ids.shippers[o.shipper]
      if (o.status === 'delivered') {
        patch.delivered_at = at(last)
        if (!online) patch.payment_status = 'paid'
      }
    }
  }
  if (promoId && o.status !== 'delivered') patch.promo_counted = 0
  patchOrder(db, id, patch)
  if (live && o.status === 'placed') db.prepare('update orders set confirm_deadline = ? where id = ?').run(iso(addMinutes(t0, reachedAt + CONFIRM_TIMEOUT_MIN)), id)

  if (withReview && o.status === 'delivered') {
    const stars = rand() < 0.62 ? 5 : rand() < 0.7 ? 4 : rand() < 0.6 ? 3 : 2
    const rv = insertReview(db, {
      orderId: id, restaurantId: rid, customerId: cust, rating: stars, comment: rand() < 0.75 ? REVIEW_COMMENTS[Math.floor(rand() * REVIEW_COMMENTS.length)] : null,
      createdAt: patch.delivered_at ? iso(addMinutes(new Date(patch.delivered_at as string), 50)) : at(90),
    })
    const first = lines[0].dish
    if (rand() < 0.7) insertReviewDish(db, rv, first.id, Math.min(5, Math.max(1, stars + (rand() < 0.3 ? -1 : 0))))
  }
  return id
}

function seedHistory(db: Db, ids: Ids, now: Date, rand: () => number, pick: <T>(xs: T[]) => T) {
  const approved = RESTAURANTS.map((r, i) => ({ r, i })).filter((x) => x.r.status === 'approved')
  let made = 0
  let guard = 0
  while (made < 64 && guard++ < 800) {
    const { r, i } = pick(approved)
    const customer = Math.floor(rand() * CUSTOMERS.length)
    const addressIdx = Math.floor(rand() * CUSTOMERS[customer].addresses.length)
    const nItems = 1 + Math.floor(rand() * 3)
    const dishes = Array.from({ length: nItems }, () => ({ index: Math.floor(rand() * 20), qty: 1 + Math.floor(rand() * 2) }))
    const roll = rand()
    const status: OrderStatus = roll < 0.77 ? 'delivered' : roll < 0.85 ? 'cancelled' : roll < 0.93 ? 'rejected' : 'delivery_failed'
    // trải đều 30 ngày gần nhất, giờ cao điểm trưa và tối (giờ Việt Nam)
    const dayBack = 1 + Math.floor(rand() * 29)
    const hour = rand() < 0.5 ? 11 + Math.floor(rand() * 3) : 17 + Math.floor(rand() * 4)
    const base = vnDayStart(vnDate(addMinutes(now, -1440 * dayBack)))
    const createdAt = addMinutes(base, hour * 60 + Math.floor(rand() * 60))
    const id = makeOrder(db, ids, now, {
      customer, addressIdx, restaurant: i, dishes, method: rand() < 0.45 ? 'online' : 'cod', status, createdAt, shipper: Math.floor(rand() * SHIPPERS.length),
      promo: rand() < 0.25 ? pick(['ALO10', 'SINHVIEN', 'FREESHIP', 'GIAM20K']) : undefined,
      reason: status === 'cancelled' ? pick(['Khách đổi ý', 'Đặt nhầm món', 'Chờ lâu quá']) : status === 'rejected' ? pick(['Quán hết món', 'Quán sắp đóng cửa', 'Hết nguyên liệu']) : status === 'delivery_failed' ? pick(['Khách không nghe máy', 'Khách không có mặt tại địa chỉ']) : undefined,
    }, rand, true)
    if (id !== null) made++
    void r
  }
}

function seedLive(db: Db, ids: Ids, now: Date) {
  const mk = (o: Omit<MakeOrder, 'createdAt'> & { minsAgo: number }) => makeOrder(db, ids, now, { ...o, createdAt: addMinutes(now, -o.minsAgo) }, () => 0.5, false)
  mk({ customer: 1, addressIdx: 0, restaurant: 0, dishes: [{ index: 0, qty: 1 }, { index: 7, qty: 1 }], method: 'cod', status: 'placed', minsAgo: 2, note: 'Ít cơm, nhiều mỡ hành.' })
  mk({ customer: 0, addressIdx: 0, restaurant: 1, dishes: [{ index: 3, qty: 1 }, { index: 5, qty: 2 }], method: 'online', status: 'confirmed', minsAgo: 12 })
  mk({ customer: 3, addressIdx: 0, restaurant: 3, dishes: [{ index: 0, qty: 1 }], method: 'cod', status: 'preparing', minsAgo: 20 })
  mk({ customer: 4, addressIdx: 1, restaurant: 2, dishes: [{ index: 0, qty: 2 }, { index: 3, qty: 1 }], method: 'cod', status: 'ready', minsAgo: 25 })
  mk({ customer: 1, addressIdx: 0, restaurant: 0, dishes: [{ index: 2, qty: 1 }], method: 'online', status: 'delivering', minsAgo: 38, shipper: 0 })
  mk({ customer: 4, addressIdx: 1, restaurant: 5, dishes: [{ index: 0, qty: 2 }, { index: 4, qty: 1 }], method: 'cod', status: 'confirmed', minsAgo: 8, shipper: 0 })
  mk({ customer: 2, addressIdx: 0, restaurant: 4, dishes: [{ index: 0, qty: 1 }, { index: 1, qty: 1 }], method: 'online', status: 'placed', minsAgo: 4 })
}

export function resetDbFile(file: string) {
  for (const f of [file, `${file}-wal`, `${file}-shm`]) if (fs.existsSync(f)) fs.rmSync(f)
}

// chạy tay: npm run seed  /  npm run seed:reset
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const config = loadConfig()
  if (process.argv.includes('--reset')) resetDbFile(config.dbPath)
  const db = openDb(config.dbPath)
  const n = (db.prepare('select count(*) as n from users').get() as { n: number }).n
  if (n > 0) console.log('CSDL đã có dữ liệu. Dùng `npm run seed:reset` để xóa và nạp lại.')
  else {
    seedDatabase(db, { bcryptCost: config.bcryptCost })
    const orders = (db.prepare('select count(*) as n from orders').get() as { n: number }).n
    console.log(`Đã nạp dữ liệu mẫu: ${orders} đơn hàng. Mật khẩu chung của mọi tài khoản demo: ${DEMO_PASSWORD}`)
  }
  closeDb(db)
}
void ORDER_STATUS_LABEL
