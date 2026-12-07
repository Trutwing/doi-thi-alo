import { Router } from 'express'
import { z } from 'zod'
import { CUISINES } from '@dta/shared'
import type { Ctx } from '../context'
import { fail } from '../http/errors'
import { listAreas } from '../repositories/areas'
import { queryOf, validate } from '../middleware/validate'
import { getRestaurantDetail, listRestaurants, reviewsOfRestaurant } from '../services/restaurantService'
import { publicPromotions } from '../services/promotionService'
import { artKind, boolQuery, id, pageQuery } from './schemas'

const listQuery = pageQuery.extend({
  q: z.string().trim().max(80).optional(),
  cuisine: artKind.optional(),
  areaId: id.optional(),
  deliverAreaId: id.optional(),
  openNow: boolQuery.optional(),
  sort: z.enum(['rating', 'distance', 'fee', 'new']).optional(),
})
const detailQuery = z.object({ deliverAreaId: id.optional() })

export function publicRoutes(ctx: Ctx) {
  const r = Router()
  r.get('/areas', (_req, res) => res.json(listAreas(ctx.db)))
  r.get('/cuisines', (_req, res) => res.json(CUISINES))
  r.get('/promotions/active', (_req, res) => res.json(publicPromotions(ctx)))
  r.get('/restaurants', validate(listQuery, 'query'), (req, res) => res.json(listRestaurants(ctx, queryOf(req))))
  r.get('/restaurants/:id', validate(detailQuery, 'query'), (req, res) => {
    const rid = id.safeParse(req.params.id)
    if (!rid.success) throw fail.notFound('Không tìm thấy quán này.')
    res.json(getRestaurantDetail(ctx, rid.data, req.viewer ?? null, queryOf<{ deliverAreaId?: number }>(req).deliverAreaId))
  })
  r.get('/restaurants/:id/reviews', validate(pageQuery, 'query'), (req, res) => {
    const rid = id.safeParse(req.params.id)
    if (!rid.success) throw fail.notFound('Không tìm thấy quán này.')
    res.json(reviewsOfRestaurant(ctx, rid.data, queryOf(req)))
  })
  r.get('/health', (_req, res) => res.json({ ok: true }))
  return r
}
