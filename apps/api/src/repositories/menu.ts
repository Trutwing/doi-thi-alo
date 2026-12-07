import type { ArtKind } from '@dta/shared'
import { all, get, run, scalar, type Db } from '../db/connection'

export interface CategoryRow { id: number; restaurant_id: number; name: string; name_key: string; sort_order: number; deleted_at: string | null }
export interface DishRow {
  id: number
  restaurant_id: number
  category_id: number
  name: string
  name_key: string
  description: string
  price: number
  is_available: number
  art_kind: ArtKind
  art_seed: number
  sort_order: number
  rating_avg: number | null
  rating_count: number
}

export const categoriesOf = (db: Db, restaurantId: number) =>
  all<CategoryRow>(db, 'select * from categories where restaurant_id = ? and deleted_at is null order by sort_order, id', restaurantId)
export const categoryById = (db: Db, id: number) => get<CategoryRow>(db, 'select * from categories where id = ?', id)
export const categoryByKey = (db: Db, restaurantId: number, key: string) =>
  get<CategoryRow>(db, 'select * from categories where restaurant_id = ? and name_key = ? and deleted_at is null', restaurantId, key)
export const nextCategoryOrder = (db: Db, restaurantId: number) =>
  scalar(db, 'select coalesce(max(sort_order), 0) + 1 from categories where restaurant_id = ? and deleted_at is null', restaurantId)
export const insertCategory = (db: Db, restaurantId: number, name: string, key: string, order: number) =>
  run(db, 'insert into categories(restaurant_id, name, name_key, sort_order) values (?, ?, ?, ?)', restaurantId, name, key, order).id
export const updateCategory = (db: Db, id: number, p: { name?: string; nameKey?: string; sortOrder?: number }) =>
  run(db, 'update categories set name = coalesce(?, name), name_key = coalesce(?, name_key), sort_order = coalesce(?, sort_order) where id = ?', p.name, p.nameKey, p.sortOrder, id)
export const deleteCategory = (db: Db, id: number, at: string) => run(db, 'update categories set deleted_at = ? where id = ?', at, id)
export const liveDishCount = (db: Db, categoryId: number) =>
  scalar(db, 'select count(*) from dishes where category_id = ? and deleted_at is null', categoryId)

const dishBase = `select d.*,
    (select round(avg(rd.rating), 1) from review_dishes rd where rd.dish_id = d.id) as rating_avg,
    (select count(*) from review_dishes rd where rd.dish_id = d.id) as rating_count
  from dishes d`
export const dishesOf = (db: Db, restaurantId: number, onlyAvailable = false) =>
  all<DishRow>(db, `${dishBase} where d.restaurant_id = ? and d.deleted_at is null ${onlyAvailable ? 'and d.is_available = 1' : ''} order by d.category_id, d.sort_order, d.id`, restaurantId)
export const dishById = (db: Db, id: number) => get<DishRow & { deleted_at: string | null }>(db, `${dishBase} where d.id = ?`, id)
export const dishByKey = (db: Db, categoryId: number, key: string) =>
  get<DishRow>(db, 'select * from dishes where category_id = ? and name_key = ? and deleted_at is null', categoryId, key)
export const nextDishOrder = (db: Db, categoryId: number) =>
  scalar(db, 'select coalesce(max(sort_order), 0) + 1 from dishes where category_id = ?', categoryId)

export function insertDish(db: Db, d: {
  restaurantId: number; categoryId: number; name: string; nameKey: string; nameSearch: string; description: string; price: number
  isAvailable: boolean; artKind: ArtKind; artSeed: number; sortOrder: number
}) {
  return run(
    db,
    `insert into dishes(restaurant_id, category_id, name, name_key, name_search, description, price, is_available, art_kind, art_seed, sort_order)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    d.restaurantId, d.categoryId, d.name, d.nameKey, d.nameSearch, d.description, d.price, d.isAvailable, d.artKind, d.artSeed, d.sortOrder,
  ).id
}
export function updateDish(db: Db, id: number, p: {
  categoryId?: number; name?: string; nameKey?: string; nameSearch?: string; description?: string; price?: number
  isAvailable?: boolean; artKind?: ArtKind; artSeed?: number
}) {
  run(
    db,
    `update dishes set category_id = coalesce(?, category_id), name = coalesce(?, name), name_key = coalesce(?, name_key),
       name_search = coalesce(?, name_search), description = coalesce(?, description), price = coalesce(?, price),
       is_available = coalesce(?, is_available), art_kind = coalesce(?, art_kind), art_seed = coalesce(?, art_seed) where id = ?`,
    p.categoryId, p.name, p.nameKey, p.nameSearch, p.description, p.price, p.isAvailable, p.artKind, p.artSeed, id,
  )
}
export const softDeleteDish = (db: Db, id: number, at: string) => run(db, 'update dishes set deleted_at = ? where id = ?', at, id)
