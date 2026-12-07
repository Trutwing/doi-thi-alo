import type { Promotion, PromoType } from '@dta/shared'
import { all, get, run, type Db } from '../db/connection'

interface Row {
  id: number; code: string; description: string; type: PromoType; value: number; max_discount: number | null; min_order: number
  usage_limit: number | null; used_count: number; starts_at: string; expires_at: string; active: number
}
const toPromo = (r: Row): Promotion => ({
  id: r.id, code: r.code, description: r.description, type: r.type, value: r.value, maxDiscount: r.max_discount, minOrder: r.min_order,
  usageLimit: r.usage_limit, usedCount: r.used_count, startsAt: r.starts_at, expiresAt: r.expires_at, active: !!r.active,
})

export const listPromotions = (db: Db) => all<Row>(db, 'select * from promotions order by id desc').map(toPromo)
export const promotionById = (db: Db, id: number) => { const r = get<Row>(db, 'select * from promotions where id = ?', id); return r ? toPromo(r) : undefined }
export const promotionByCode = (db: Db, code: string) => { const r = get<Row>(db, 'select * from promotions where code = ?', code.toUpperCase()); return r ? toPromo(r) : undefined }
export const activePromotions = (db: Db, nowIso: string) =>
  all<Row>(
    db,
    `select * from promotions where active = 1 and starts_at <= ? and expires_at > ? and (usage_limit is null or used_count < usage_limit) order by min_order, id`,
    nowIso, nowIso,
  ).map(toPromo)

export function insertPromotion(db: Db, p: Omit<Promotion, 'id' | 'usedCount'>) {
  return run(
    db,
    `insert into promotions(code, description, type, value, max_discount, min_order, usage_limit, used_count, starts_at, expires_at, active)
     values (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
    p.code.toUpperCase(), p.description, p.type, p.value, p.maxDiscount, p.minOrder, p.usageLimit, p.startsAt, p.expiresAt, p.active,
  ).id
}
export function updatePromotion(db: Db, id: number, p: Omit<Promotion, 'id' | 'usedCount'>) {
  run(
    db,
    `update promotions set code = ?, description = ?, type = ?, value = ?, max_discount = ?, min_order = ?, usage_limit = ?,
       starts_at = ?, expires_at = ?, active = ? where id = ?`,
    p.code.toUpperCase(), p.description, p.type, p.value, p.maxDiscount, p.minOrder, p.usageLimit, p.startsAt, p.expiresAt, p.active, id,
  )
}
export const deletePromotion = (db: Db, id: number) => run(db, 'delete from promotions where id = ?', id)
/** Số đơn (kể cả đơn đã hủy) còn tham chiếu mã này; có đơn thì không xóa được vì khóa ngoại. */
export const promotionOrderCount = (db: Db, id: number) => get<{ c: number }>(db, 'select count(*) as c from orders where promo_id = ?', id)!.c
export const bumpUsed = (db: Db, id: number, delta: 1 | -1) =>
  run(db, 'update promotions set used_count = max(0, used_count + ?) where id = ?', delta, id)
