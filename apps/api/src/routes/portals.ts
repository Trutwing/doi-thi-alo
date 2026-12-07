import { Router } from 'express'
import { z } from 'zod'
import type { Ctx } from '../context'
import { requireRole, viewerOf } from '../middleware/auth'
import { bodyOf, queryOf, validate } from '../middleware/validate'
import * as menu from '../services/menuService'
import * as rest from '../services/restaurantService'
import * as orders from '../services/orderService'
import { restaurantStats } from '../services/statsService'
import { artKind, dateText, hhmm, id, phone, restaurantBody } from './schemas'

const patchRestaurant = restaurantBody.partial().extend({ isOpen: z.boolean().optional(), openTime: hhmm.optional(), closeTime: hhmm.optional(), phone: phone.optional() })
const dishBody = z.object({
  categoryId: id, name: z.string().trim().min(2, 'Tên món có ít nhất 2 ký tự.').max(80), description: z.string().trim().max(300).optional(),
  price: z.number('Hãy nhập giá món.').int().min(1000, 'Giá món tối thiểu 1.000đ.').max(5_000_000), isAvailable: z.boolean().optional(), artKind, artSeed: z.number().int().min(0).max(100000).optional(),
})
const categoryBody = z.object({ name: z.string().trim().min(2, 'Tên danh mục có ít nhất 2 ký tự.').max(50), sortOrder: z.number().int().min(0).optional() })
const statsQuery = z.object({ range: z.enum(['day', 'month']).default('day'), date: dateText.optional() })

/** Chủ quán (FR15, FR16, FR19) */
export function restaurantPortalRoutes(ctx: Ctx) {
  const r = Router()
  r.use('/restaurant', requireRole('restaurant'))
  r.get('/restaurant/me', (req, res) => res.json(rest.myRestaurant(ctx, viewerOf(req))))
  r.patch('/restaurant/me', validate(patchRestaurant), (req, res) => res.json(rest.updateMyRestaurant(ctx, viewerOf(req), bodyOf(req))))
  r.get('/restaurant/menu', (req, res) => {
    const v = viewerOf(req)
    res.json(v.restaurantId ? menu.menuOf(ctx, v.restaurantId) : [])
  })
  r.post('/restaurant/categories', validate(categoryBody), (req, res) => res.status(201).json(menu.createCategory(ctx, viewerOf(req), bodyOf<{ name: string }>(req).name)))
  r.patch('/restaurant/categories/:id', validate(categoryBody.partial()), (req, res) => res.json(menu.editCategory(ctx, viewerOf(req), id.parse(req.params.id), bodyOf(req))))
  r.delete('/restaurant/categories/:id', (req, res) => {
    menu.removeCategory(ctx, viewerOf(req), id.parse(req.params.id))
    res.status(204).end()
  })
  r.post('/restaurant/dishes', validate(dishBody), (req, res) => res.status(201).json(menu.createDish(ctx, viewerOf(req), bodyOf(req))))
  r.patch('/restaurant/dishes/:id', validate(dishBody.partial()), (req, res) => res.json(menu.editDish(ctx, viewerOf(req), id.parse(req.params.id), bodyOf(req))))
  r.delete('/restaurant/dishes/:id', (req, res) => {
    menu.removeDish(ctx, viewerOf(req), id.parse(req.params.id))
    res.status(204).end()
  })
  r.get('/restaurant/stats', validate(statsQuery, 'query'), (req, res) => {
    const q = queryOf<{ range: 'day' | 'month'; date?: string }>(req)
    res.json(restaurantStats(ctx, viewerOf(req), q.range, q.date))
  })
  return r
}

/** Shipper (FR20) */
export function shipperRoutes(ctx: Ctx) {
  const r = Router()
  r.use('/shipper', requireRole('shipper'))
  r.get('/shipper/pool', (_req, res) => res.json(orders.shipperPool(ctx)))
  r.get('/shipper/summary', (req, res) => res.json(orders.shipperSummary(ctx, viewerOf(req))))
  return r
}
