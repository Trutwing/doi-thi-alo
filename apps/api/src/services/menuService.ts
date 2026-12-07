import type { ArtKind, Dish, MenuCategory } from '@dta/shared'
import type { Ctx } from '../context'
import { transaction } from '../db/connection'
import { fail } from '../http/errors'
import {
  categoriesOf, categoryById, categoryByKey, deleteCategory, dishById, dishByKey, dishesOf, insertCategory, insertDish,
  liveDishCount, nextCategoryOrder, nextDishOrder, softDeleteDish, updateCategory, updateDish, type DishRow,
} from '../repositories/menu'
import { iso } from '../util/time'
import { hashString } from '../util/text'
import { nameKey, searchKey, type Viewer } from './common'

export const toDish = (d: DishRow): Dish => ({
  id: d.id, categoryId: d.category_id, name: d.name, description: d.description, price: d.price, isAvailable: !!d.is_available,
  artKind: d.art_kind, artSeed: d.art_seed, rating: d.rating_avg, ratingCount: d.rating_count,
})

export function menuOf(ctx: Ctx, restaurantId: number, onlyAvailable = false): MenuCategory[] {
  const dishes = dishesOf(ctx.db, restaurantId, onlyAvailable)
  return categoriesOf(ctx.db, restaurantId)
    .map((c) => ({ id: c.id, name: c.name, sortOrder: c.sort_order, dishes: dishes.filter((d) => d.category_id === c.id).map(toDish) }))
    .filter((c) => !onlyAvailable || c.dishes.length > 0)
}

function myRestaurantId(v: Viewer): number {
  if (v.restaurantId === null) throw fail.notFound('Tài khoản này chưa có quán.')
  return v.restaurantId
}
const ownCategory = (ctx: Ctx, v: Viewer, id: number) => {
  const c = categoryById(ctx.db, id)
  if (!c || c.deleted_at || c.restaurant_id !== myRestaurantId(v)) throw fail.notFound('Không tìm thấy danh mục này.')
  return c
}
const ownDish = (ctx: Ctx, v: Viewer, id: number) => {
  const d = dishById(ctx.db, id)
  if (!d || d.deleted_at || d.restaurant_id !== myRestaurantId(v)) throw fail.notFound('Không tìm thấy món này.')
  return d
}

export function createCategory(ctx: Ctx, v: Viewer, name: string): MenuCategory {
  const rid = myRestaurantId(v)
  // BR17: tên danh mục duy nhất trong quán
  if (categoryByKey(ctx.db, rid, nameKey(name))) throw fail.conflict(`Danh mục "${name}" đã có trong thực đơn.`, 'BR17', { name: 'Tên danh mục đã tồn tại.' })
  const id = insertCategory(ctx.db, rid, name, nameKey(name), nextCategoryOrder(ctx.db, rid))
  const c = categoryById(ctx.db, id)!
  return { id, name: c.name, sortOrder: c.sort_order, dishes: [] }
}

export function editCategory(ctx: Ctx, v: Viewer, id: number, p: { name?: string; sortOrder?: number }) {
  const c = ownCategory(ctx, v, id)
  if (p.name) {
    const clash = categoryByKey(ctx.db, c.restaurant_id, nameKey(p.name))
    if (clash && clash.id !== id) throw fail.conflict(`Danh mục "${p.name}" đã có trong thực đơn.`, 'BR17', { name: 'Tên danh mục đã tồn tại.' })
  }
  updateCategory(ctx.db, id, { name: p.name, nameKey: p.name ? nameKey(p.name) : undefined, sortOrder: p.sortOrder })
  const n = categoryById(ctx.db, id)!
  return { id, name: n.name, sortOrder: n.sort_order }
}

export function removeCategory(ctx: Ctx, v: Viewer, id: number) {
  ownCategory(ctx, v, id)
  if (liveDishCount(ctx.db, id) > 0) throw fail.business('Danh mục còn món. Hãy xóa hoặc chuyển món sang danh mục khác trước.')
  deleteCategory(ctx.db, id, iso(ctx.clock.now())) // xóa mềm: món cũ vẫn còn trỏ tới danh mục này
}

export interface DishInput { categoryId: number; name: string; description?: string; price: number; isAvailable?: boolean; artKind: ArtKind; artSeed?: number }

export function createDish(ctx: Ctx, v: Viewer, input: DishInput): Dish {
  const cat = ownCategory(ctx, v, input.categoryId)
  // BR17: tên món duy nhất trong danh mục
  if (dishByKey(ctx.db, cat.id, nameKey(input.name))) throw fail.conflict(`Món "${input.name}" đã có trong danh mục "${cat.name}".`, 'BR17', { name: 'Tên món đã tồn tại trong danh mục.' })
  const id = insertDish(ctx.db, {
    restaurantId: cat.restaurant_id, categoryId: cat.id, name: input.name, nameKey: nameKey(input.name), nameSearch: searchKey(input.name),
    description: input.description ?? '', price: input.price, isAvailable: input.isAvailable ?? true, artKind: input.artKind,
    artSeed: input.artSeed ?? hashString(input.name) % 997, sortOrder: nextDishOrder(ctx.db, cat.id),
  })
  return toDish(dishById(ctx.db, id)!)
}

export function editDish(ctx: Ctx, v: Viewer, id: number, p: Partial<DishInput>): Dish {
  const d = ownDish(ctx, v, id)
  return transaction(ctx.db, () => {
    const targetCat = p.categoryId ? ownCategory(ctx, v, p.categoryId) : null
    const catId = targetCat?.id ?? d.category_id
    const name = p.name ?? d.name
    if (p.name || p.categoryId) {
      const clash = dishByKey(ctx.db, catId, nameKey(name))
      if (clash && clash.id !== id) throw fail.conflict(`Món "${name}" đã có trong danh mục này.`, 'BR17', { name: 'Tên món đã tồn tại trong danh mục.' })
    }
    updateDish(ctx.db, id, {
      categoryId: p.categoryId, name: p.name, nameKey: p.name ? nameKey(p.name) : undefined, nameSearch: p.name ? searchKey(p.name) : undefined,
      description: p.description, price: p.price, isAvailable: p.isAvailable, artKind: p.artKind, artSeed: p.artSeed,
    })
    return toDish(dishById(ctx.db, id)!)
  })
}

export function removeDish(ctx: Ctx, v: Viewer, id: number) {
  ownDish(ctx, v, id)
  softDeleteDish(ctx.db, id, iso(ctx.clock.now())) // xóa mềm để đơn cũ vẫn giữ được tên và giá đã chụp
}
