import type { ArtKind, Paged, RestaurantCard, RestaurantDetail, RestaurantManage, RestaurantStatus, ReviewDto } from '@dta/shared'
import type { Ctx } from '../context'
import { fail } from '../http/errors'
import { areaById } from '../repositories/areas'
import {
  listForAdmin, matchedDishes, ratingDistribution, restaurantById, restaurantByOwner, searchApproved, setRestaurantStatus, updateRestaurant,
} from '../repositories/restaurants'
import { dishRatingsOf, listReviews } from '../repositories/reviews'
import { maskName } from '../util/text'
import { iso } from '../util/time'
import { normalizeText } from '@dta/shared'
import { menuOf } from './menuService'
import { offsetOf, paged, searchKey, toCard, toManage, type PageQuery, type Viewer } from './common'

export interface ListQuery extends PageQuery {
  q?: string
  cuisine?: ArtKind
  areaId?: number
  deliverAreaId?: number
  openNow?: boolean
  sort?: 'rating' | 'distance' | 'fee' | 'new'
}

/** FR04: tìm quán và món. Chỉ quán đã duyệt (BR02); có địa chỉ giao thì tính phí và đánh dấu quán ngoài bán kính (BR04, BR13). */
export function listRestaurants(ctx: Ctx, q: ListQuery): Paged<RestaurantCard> {
  const now = ctx.clock.now()
  const deliverArea = q.deliverAreaId ? areaById(ctx.db, q.deliverAreaId) : undefined
  if (q.deliverAreaId && !deliverArea) throw fail.validation('Khu vực giao hàng không hợp lệ.', { deliverAreaId: 'Chọn khu vực trong danh sách.' })
  const term = q.q ? normalizeText(q.q) : undefined
  const rows = searchApproved(ctx.db, { q: term, cuisine: q.cuisine, areaId: q.areaId })
  let cards = rows.map((r) => toCard(r, now, deliverArea))
  if (q.openNow) cards = cards.filter((c) => c.isOpenNow)
  if (term) {
    const dishes = matchedDishes(ctx.db, cards.map((c) => c.id), term)
    for (const c of cards) {
      const m = dishes.filter((d) => d.restaurant_id === c.id).slice(0, 3)
      if (m.length) c.matchedDishes = m.map((d) => ({ id: d.id, name: d.name, price: d.price }))
    }
  }
  const sort = q.sort ?? (deliverArea ? 'distance' : 'rating')
  const byKey = (a: RestaurantCard, b: RestaurantCard): number => {
    switch (sort) {
      case 'distance': return (a.distanceKm ?? 0) - (b.distanceKm ?? 0)
      case 'fee': return (a.deliveryFee ?? 0) - (b.deliveryFee ?? 0)
      case 'new': return b.id - a.id
      default: return (b.rating ?? 0) - (a.rating ?? 0) || b.ratingCount - a.ratingCount
    }
  }
  // quán giao được và đang mở xếp trước, quán ngoài bán kính xếp cuối
  const rank = (c: RestaurantCard) => (c.deliverable === false ? 2 : 0) + (c.isOpenNow ? 0 : 1)
  cards.sort((a, b) => rank(a) - rank(b) || byKey(a, b) || a.id - b.id)
  const total = cards.length
  return paged(cards.slice(offsetOf(q), offsetOf(q) + q.pageSize), total, q)
}

/** FR05: BR02: quán chưa duyệt chỉ chủ quán và admin xem được. */
export function getRestaurantDetail(ctx: Ctx, id: number, viewer: Viewer | null, deliverAreaId?: number): RestaurantDetail {
  const r = restaurantById(ctx.db, id)
  const privileged = viewer && (viewer.role === 'admin' || (viewer.role === 'restaurant' && viewer.restaurantId === id))
  if (!r || (r.status !== 'approved' && !privileged)) throw fail.notFound('Không tìm thấy quán này.')
  const area = deliverAreaId ? areaById(ctx.db, deliverAreaId) : undefined
  const card = toCard(r, ctx.clock.now(), area)
  return { ...card, phone: r.phone, menu: menuOf(ctx, id), ratingDistribution: ratingDistribution(ctx.db, id) }
}

export function reviewsOfRestaurant(ctx: Ctx, id: number, q: PageQuery): Paged<ReviewDto> {
  const r = restaurantById(ctx.db, id)
  if (!r || r.status !== 'approved') throw fail.notFound('Không tìm thấy quán này.')
  const { rows, total } = listReviews(ctx.db, id, q.pageSize, offsetOf(q))
  const items = rows.map((rv) => ({
    id: rv.id, orderId: rv.order_id, rating: rv.rating, comment: rv.comment, customerName: maskName(rv.customer_name), createdAt: rv.created_at,
    dishRatings: dishRatingsOf(ctx.db, rv.id).map((d) => ({ dishId: d.dish_id, dishName: d.dish_name, rating: d.rating })),
  }))
  return paged(items, total, q)
}

// ---------- Chủ quán ----------
export function myRestaurant(ctx: Ctx, v: Viewer): RestaurantManage {
  const r = restaurantByOwner(ctx.db, v.id)
  if (!r) throw fail.notFound('Tài khoản này chưa có quán.')
  return toManage(r)
}

export interface RestaurantPatch {
  name?: string; description?: string; street?: string; areaId?: number; phone?: string; cuisine?: ArtKind
  openTime?: string; closeTime?: string; deliveryRadiusKm?: number; prepMinutes?: number; isOpen?: boolean
}
export function updateMyRestaurant(ctx: Ctx, v: Viewer, p: RestaurantPatch): RestaurantManage {
  const r = restaurantByOwner(ctx.db, v.id)
  if (!r) throw fail.notFound('Tài khoản này chưa có quán.')
  if (p.areaId && !areaById(ctx.db, p.areaId)) throw fail.validation('Khu vực không hợp lệ.', { areaId: 'Chọn khu vực trong danh sách.' })
  updateRestaurant(ctx.db, r.id, { ...p, nameSearch: p.name ? searchKey(p.name) : undefined })
  return toManage(restaurantById(ctx.db, r.id)!)
}

// ---------- Admin duyệt quán (FR24) ----------
export const adminListRestaurants = (ctx: Ctx, f: { status?: RestaurantStatus; q?: string }): RestaurantManage[] =>
  listForAdmin(ctx.db, { status: f.status, q: f.q ? searchKey(f.q) : undefined }).map(toManage)

export function adminSetRestaurantStatus(ctx: Ctx, admin: Viewer, id: number, to: 'approved' | 'rejected' | 'suspended', reason: string | null): RestaurantManage {
  const r = restaurantById(ctx.db, id)
  if (!r) throw fail.notFound('Không tìm thấy quán này.')
  if (to !== 'approved' && (reason ?? '').trim().length < 3) throw fail.validation('Vui lòng nhập lý do.', { reason: 'Vui lòng nhập lý do.' })
  if (to === 'rejected' && r.status !== 'pending') throw fail.conflict('Chỉ từ chối được quán đang chờ duyệt.')
  if (to === 'suspended' && r.status !== 'approved') throw fail.conflict('Chỉ tạm ngưng được quán đang hoạt động.')
  if (to === 'approved' && r.status === 'approved') throw fail.conflict('Quán này đã được duyệt.')
  setRestaurantStatus(ctx.db, id, to, to === 'approved' ? null : reason!.trim())
  ctx.bus.emit({
    type: 'restaurant.statusChanged', at: iso(ctx.clock.now()), restaurantId: id, ownerId: r.owner_id, status: to,
    reason: reason?.trim() ?? null, actor: { id: admin.id, role: 'admin', name: admin.name }, name: r.name,
  })
  return toManage(restaurantById(ctx.db, id)!)
}
