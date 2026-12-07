import { Router } from 'express'
import { z } from 'zod'
import type { PromotionInput, Role } from '@dta/shared'
import type { Ctx } from '../context'
import { requireRole, viewerOf } from '../middleware/auth'
import { bodyOf, queryOf, validate } from '../middleware/validate'
import * as admin from '../services/adminService'
import * as promos from '../services/promotionService'
import * as rest from '../services/restaurantService'
import { adminStats, ordersCsv } from '../services/statsService'
import { boolQuery, dateText, email, id, name, pageQuery, password, phone, promotionBody } from './schemas'

const userQuery = pageQuery.extend({ role: z.enum(['customer', 'restaurant', 'shipper', 'admin']).optional(), q: z.string().trim().max(80).optional(), locked: boolQuery.optional() })
const createUserBody = z.object({ name, email, phone, password, role: z.enum(['customer', 'shipper', 'admin'], 'Chọn vai trò trong danh sách.') })
const updateUserBody = z.object({ name: name.optional(), phone: phone.optional(), role: z.enum(['customer', 'shipper', 'admin']).optional() })
const reasonBody = z.object({ reason: z.string().trim().min(3, 'Vui lòng nhập lý do (ít nhất 3 ký tự).').max(300) })
const rangeQuery = z.object({ from: dateText.optional(), to: dateText.optional() })
const restaurantsQuery = z.object({ status: z.enum(['pending', 'approved', 'rejected', 'suspended']).optional(), q: z.string().trim().max(80).optional() })

/** Quản trị (FR23 đến FR28) */
export function adminRoutes(ctx: Ctx) {
  const r = Router()
  r.use('/admin', requireRole('admin'))

  r.get('/admin/users', validate(userQuery, 'query'), (req, res) => res.json(admin.adminListUsers(ctx, queryOf(req))))
  r.post('/admin/users', validate(createUserBody), (req, res) => res.status(201).json(admin.adminCreateUser(ctx, viewerOf(req), bodyOf(req))))
  r.patch('/admin/users/:id', validate(updateUserBody), (req, res) => res.json(admin.adminUpdateUser(ctx, viewerOf(req), id.parse(req.params.id), bodyOf<{ name?: string; phone?: string; role?: Role }>(req))))
  r.post('/admin/users/:id/lock', (req, res) => res.json(admin.adminSetLocked(ctx, viewerOf(req), id.parse(req.params.id), true)))
  r.post('/admin/users/:id/unlock', (req, res) => res.json(admin.adminSetLocked(ctx, viewerOf(req), id.parse(req.params.id), false)))

  r.get('/admin/restaurants', validate(restaurantsQuery, 'query'), (req, res) => res.json(rest.adminListRestaurants(ctx, queryOf(req))))
  r.post('/admin/restaurants/:id/approve', (req, res) => res.json(rest.adminSetRestaurantStatus(ctx, viewerOf(req), id.parse(req.params.id), 'approved', null)))
  r.post('/admin/restaurants/:id/reject', validate(reasonBody), (req, res) =>
    res.json(rest.adminSetRestaurantStatus(ctx, viewerOf(req), id.parse(req.params.id), 'rejected', bodyOf<{ reason: string }>(req).reason)))
  r.post('/admin/restaurants/:id/suspend', validate(reasonBody), (req, res) =>
    res.json(rest.adminSetRestaurantStatus(ctx, viewerOf(req), id.parse(req.params.id), 'suspended', bodyOf<{ reason: string }>(req).reason)))

  r.get('/admin/shippers', (_req, res) => res.json(admin.adminShippers(ctx)))

  r.get('/admin/promotions', (_req, res) => res.json(promos.adminListPromotions(ctx)))
  r.post('/admin/promotions', validate(promotionBody), (req, res) => res.status(201).json(promos.createPromotion(ctx, viewerOf(req), bodyOf<PromotionInput>(req))))
  r.patch('/admin/promotions/:id', validate(promotionBody), (req, res) => res.json(promos.editPromotion(ctx, viewerOf(req), id.parse(req.params.id), bodyOf<PromotionInput>(req))))
  r.delete('/admin/promotions/:id', (req, res) => {
    promos.removePromotion(ctx, viewerOf(req), id.parse(req.params.id))
    res.status(204).end()
  })

  r.get('/admin/stats', validate(rangeQuery, 'query'), (req, res) => {
    const q = queryOf<{ from?: string; to?: string }>(req)
    res.json(adminStats(ctx, q.from, q.to))
  })
  r.get('/admin/export/orders.csv', validate(rangeQuery, 'query'), (req, res) => {
    const q = queryOf<{ from?: string; to?: string }>(req)
    res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="don-hang.csv"' }).send(ordersCsv(ctx, q.from, q.to))
  })
  r.get('/admin/audit', validate(pageQuery, 'query'), (req, res) => res.json(admin.adminAudit(ctx, queryOf(req))))
  return r
}
