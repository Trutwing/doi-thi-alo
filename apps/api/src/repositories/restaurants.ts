import type { ArtKind, RestaurantStatus } from '@dta/shared'
import { all, get, run, type Db } from '../db/connection'

export interface RestaurantRow {
  id: number
  owner_id: number
  name: string
  name_search: string
  description: string
  cuisine: ArtKind
  area_id: number
  area_name: string
  area_lat: number
  area_lng: number
  street: string
  phone: string
  open_time: string
  close_time: string
  is_open: number
  delivery_radius_km: number
  prep_minutes: number
  art_seed: number
  status: RestaurantStatus
  reject_reason: string | null
  created_at: string
  owner_name: string
  owner_email: string
  owner_phone: string
  rating_avg: number | null
  rating_count: number
}

// Quán đặt ở tâm khu vực của mình (cột lat/lng riêng không cần: khoảng cách chỉ là ước lượng theo khu vực)
const base = `select r.*, a.name as area_name, a.lat as area_lat, a.lng as area_lng,
    u.name as owner_name, u.email as owner_email, u.phone as owner_phone,
    (select round(avg(rv.rating), 1) from reviews rv where rv.restaurant_id = r.id) as rating_avg,
    (select count(*) from reviews rv where rv.restaurant_id = r.id) as rating_count
  from restaurants r join areas a on a.id = r.area_id join users u on u.id = r.owner_id`

export const restaurantById = (db: Db, id: number) => get<RestaurantRow>(db, `${base} where r.id = ?`, id)
export const restaurantByOwner = (db: Db, ownerId: number) => get<RestaurantRow>(db, `${base} where r.owner_id = ?`, ownerId)

export function insertRestaurant(db: Db, r: {
  ownerId: number; name: string; nameSearch: string; description: string; cuisine: ArtKind; areaId: number; street: string; phone: string
  openTime: string; closeTime: string; deliveryRadiusKm: number; prepMinutes: number; artSeed: number; status: RestaurantStatus; rejectReason?: string | null; createdAt: string
}): number {
  return run(
    db,
    `insert into restaurants(owner_id, name, name_search, description, cuisine, area_id, street, phone, open_time, close_time, is_open,
       delivery_radius_km, prep_minutes, art_seed, status, reject_reason, created_at)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?)`,
    r.ownerId, r.name, r.nameSearch, r.description, r.cuisine, r.areaId, r.street, r.phone, r.openTime, r.closeTime,
    r.deliveryRadiusKm, r.prepMinutes, r.artSeed, r.status, r.rejectReason ?? null, r.createdAt,
  ).id
}

export function updateRestaurant(db: Db, id: number, p: {
  name?: string; nameSearch?: string; description?: string; cuisine?: ArtKind; areaId?: number; street?: string; phone?: string
  openTime?: string; closeTime?: string; isOpen?: boolean; deliveryRadiusKm?: number; prepMinutes?: number
}) {
  run(
    db,
    `update restaurants set name = coalesce(?, name), name_search = coalesce(?, name_search), description = coalesce(?, description),
       cuisine = coalesce(?, cuisine), area_id = coalesce(?, area_id), street = coalesce(?, street), phone = coalesce(?, phone),
       open_time = coalesce(?, open_time), close_time = coalesce(?, close_time), is_open = coalesce(?, is_open),
       delivery_radius_km = coalesce(?, delivery_radius_km), prep_minutes = coalesce(?, prep_minutes) where id = ?`,
    p.name, p.nameSearch, p.description, p.cuisine, p.areaId, p.street, p.phone, p.openTime, p.closeTime, p.isOpen,
    p.deliveryRadiusKm, p.prepMinutes, id,
  )
}

export const setRestaurantStatus = (db: Db, id: number, status: RestaurantStatus, reason: string | null) =>
  run(db, 'update restaurants set status = ?, reject_reason = ? where id = ?', status, reason, id)

/** Danh sách quán đã duyệt (BR02), lọc thô bằng SQL; khoảng cách và giờ mở cửa do service tính. */
export function searchApproved(db: Db, f: { q?: string; cuisine?: string; areaId?: number }) {
  const where = ["r.status = 'approved'"]
  const params: (string | number)[] = []
  if (f.cuisine) { where.push('r.cuisine = ?'); params.push(f.cuisine) }
  if (f.areaId) { where.push('r.area_id = ?'); params.push(f.areaId) }
  if (f.q) {
    const like = `%${f.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`
    where.push(`(r.name_search like ? escape '\\' or exists (select 1 from dishes d where d.restaurant_id = r.id and d.deleted_at is null and d.name_search like ? escape '\\'))`)
    params.push(like, like)
  }
  return all<RestaurantRow>(db, `${base} where ${where.join(' and ')} order by r.id`, ...params)
}

export function matchedDishes(db: Db, restaurantIds: number[], q: string) {
  if (restaurantIds.length === 0) return []
  const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`
  return all<{ id: number; restaurant_id: number; name: string; price: number }>(
    db,
    `select id, restaurant_id, name, price from dishes where deleted_at is null and name_search like ? escape '\\' and restaurant_id in (${restaurantIds.map(() => '?').join(',')}) order by id`,
    like, ...restaurantIds,
  )
}

export function listForAdmin(db: Db, f: { status?: RestaurantStatus; q?: string }) {
  const where = ['1 = 1']
  const params: string[] = []
  if (f.status) { where.push('r.status = ?'); params.push(f.status) }
  if (f.q) {
    where.push("r.name_search like ? escape '\\'")
    params.push(`%${f.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`)
  }
  return all<RestaurantRow>(db, `${base} where ${where.join(' and ')} order by case r.status when 'pending' then 0 else 1 end, r.id desc`, ...params)
}

export function ratingDistribution(db: Db, restaurantId: number): Record<'1' | '2' | '3' | '4' | '5', number> {
  const out = { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 }
  for (const r of all<{ rating: number; n: number }>(db, 'select rating, count(*) as n from reviews where restaurant_id = ? group by rating', restaurantId))
    out[String(r.rating) as keyof typeof out] = r.n
  return out
}
