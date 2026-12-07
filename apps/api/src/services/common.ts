import type { Address, Area, Paged, RestaurantCard, RestaurantManage, Role, User } from '@dta/shared'
import { distanceKm, normalizeText } from '@dta/shared'
import type { Db } from '../db/connection'
import type { AddressRow } from '../repositories/addresses'
import type { RestaurantRow } from '../repositories/restaurants'
import { restaurantIdOfOwner, type UserRow } from '../repositories/users'
import { isOpenNow } from '../util/time'
import { defaultDeliveryFee } from '../domain/pricing'

/** Người đang gọi API (lấy từ JWT rồi đọc lại CSDL, nên khóa tài khoản có hiệu lực ngay). */
export interface Viewer {
  id: number
  role: Role
  name: string
  restaurantId: number | null
}

export interface PageQuery { page: number; pageSize: number }
export function paged<T>(items: T[], total: number, q: PageQuery): Paged<T> {
  return { items, total, page: q.page, pageSize: q.pageSize }
}
export const offsetOf = (q: PageQuery) => (q.page - 1) * q.pageSize

export const nameKey = (s: string) => normalizeText(s).replace(/\s+/g, ' ')
export const searchKey = (s: string) => normalizeText(s)

export function toUser(db: Db, u: UserRow): User {
  return {
    id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, isLocked: !!u.is_locked, createdAt: u.created_at,
    restaurantId: u.role === 'restaurant' ? restaurantIdOfOwner(db, u.id) : null,
  }
}

export const toAddress = (a: AddressRow): Address => ({
  id: a.id, label: a.label, recipientName: a.recipient_name, phone: a.phone, street: a.street, areaId: a.area_id, areaName: a.area_name, isDefault: !!a.is_default,
})

/**
 * Tọa độ quán = tâm khu vực cộng độ lệch nhỏ cố định theo art_seed (tối đa khoảng 1,3 km) để mỗi quán có khoảng cách riêng.
 * Khoảng cách chỉ là ước lượng theo khu vực; bản thật sẽ dùng geocoding của địa chỉ.
 */
export function restaurantCoords(r: Pick<RestaurantRow, 'area_lat' | 'area_lng' | 'art_seed'>) {
  const dLat = ((r.art_seed % 21) - 10) * 0.0012
  const dLng = (((r.art_seed >> 5) % 21) - 10) * 0.0012
  return { lat: r.area_lat + dLat, lng: r.area_lng + dLng }
}

export const distanceToArea = (r: RestaurantRow, area: Area) => distanceKm(restaurantCoords(r), area)

export function toCard(r: RestaurantRow, now: Date, deliverArea?: Area): RestaurantCard {
  const km = deliverArea ? distanceToArea(r, deliverArea) : null
  return {
    id: r.id, name: r.name, description: r.description, cuisine: r.cuisine, areaId: r.area_id, areaName: r.area_name, street: r.street,
    rating: r.rating_avg, ratingCount: r.rating_count, isOpenNow: isOpenNow(!!r.is_open, r.open_time, r.close_time, now),
    openTime: r.open_time, closeTime: r.close_time, prepMinutes: r.prep_minutes, deliveryRadiusKm: r.delivery_radius_km, artSeed: r.art_seed,
    distanceKm: km, deliveryFee: km === null ? null : defaultDeliveryFee.fee(km), deliverable: km === null ? null : km <= r.delivery_radius_km,
  }
}

export function toManage(r: RestaurantRow): RestaurantManage {
  return {
    id: r.id, name: r.name, description: r.description, cuisine: r.cuisine, areaId: r.area_id, areaName: r.area_name, street: r.street, phone: r.phone,
    openTime: r.open_time, closeTime: r.close_time, isOpen: !!r.is_open, deliveryRadiusKm: r.delivery_radius_km, prepMinutes: r.prep_minutes,
    artSeed: r.art_seed, status: r.status, rejectReason: r.reject_reason,
    owner: { id: r.owner_id, name: r.owner_name, email: r.owner_email, phone: r.owner_phone }, createdAt: r.created_at,
  }
}
